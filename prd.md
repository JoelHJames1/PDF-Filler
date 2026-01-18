igh-level system architecture.
The application will follow a three-tier architecture with a React front-end, a Node.js/Express back-end, and MongoDB for data storage. The React front-end provides the user interface for PDF viewing and editing, handling file uploads, and offering tools (text input, image insertion, signature drawing, form filling, etc.). It uses the Mozilla PDF.js library (or a React wrapper like react-pdf) to render PDF pages in the browser for a smooth viewing experience. The Node/Express back-end exposes a RESTful API that the front-end calls for heavy PDF operations (applying edits, compressing files, merging, converting images) and for authentication. The back-end will utilize in-memory processing and PDF libraries (e.g. pdf-lib) to manipulate PDF binaries and return results. A MongoDB (hosted on DigitalOcean) stores persistent data such as user accounts, document metadata, and possibly references to stored PDF files or jobs. For large file storage (original and edited PDFs), the system can use either the server’s filesystem or cloud object storage (e.g. DigitalOcean Spaces), with the database storing file paths or IDs rather than raw file data. This separation keeps user data (login info, doc metadata, etc.) in MongoDB and the bulky PDF/image files in a more suitable storage service.

Data Flow: When a user uploads a PDF or images on the front-end, the file may be optimistically uploaded to the back-end (to avoid large files staying long in the browser). The user can then preview and edit the PDF in-browser via PDF.js. Upon finishing edits or selecting an operation (compress, merge, convert), the front-end sends an API request to the back-end with the necessary data (e.g. an edit JSON payload and a reference to the file, or images to merge). The back-end performs the PDF processing using dedicated modules (for edit/compress/merge) and returns the resulting PDF file (either as a download response or by providing a new file ID for retrieval). The system is stateless regarding editing sessions – all state (e.g. current edits) is maintained on the client until submission, and the server simply processes inputs and produces outputs. Users can choose to save edited documents: in that case the back-end will store the new PDF (in file storage) and create a document record in MongoDB linking the user to that file for later retrieval.

Deployment Considerations: The React app will be a static bundle served via a CDN or static hosting, communicating with the Node/Express API (which could be hosted on a DigitalOcean Droplet or App Platform). MongoDB (DO Managed DB) is accessed by the Node API. The architecture supports horizontal scaling: since JWT-based auth is stateless, multiple Node instances can serve requests, and files can be stored in a shared bucket. The diagram above illustrates the component interactions: the user’s browser communicates with the React front-end (which may itself be served from the Node server or separately), which in turn makes API calls to the Node/Express backend. The Node backend interacts with MongoDB for user data and with file storage for PDFs/images.

MongoDB Data Models

We will design MongoDB collections for Users, Documents, and Jobs/Tasks (and possibly Versions if version history is required):

User Model: Stores user account information for authentication and ownership. Fields: username (or email), passwordHash (the hashed password using bcrypt), createdAt timestamp, and any profile info needed. Each user gets a unique ID. The user collection will allow lookups by username/email for login. Example:

{
  "_id": ObjectId("..."),
  "email": "john.doe@example.com",
  "username": "johndoe",
  "passwordHash": "<bcrypt-hash>",
  "createdAt": ISODate("2026-01-17T...Z")
}


Passwords are never stored in plaintext – they are securely hashed (e.g. bcrypt) so that even if the DB is compromised, original passwords aren’t exposed.

Document Model: Represents a PDF document that a user has uploaded or processed. Fields: ownerId (reference to User), fileName, filePath or fileUrl (location in storage or an ID if using GridFS), size, pagesCount, uploadedAt, and perhaps an array of versions. If versioning is needed, the Document can either store only the latest version and older ones as separate entries, or embed a versions sub-collection. Example:

{
  "_id": ObjectId("..."),
  "ownerId": ObjectId("..."),
  "fileName": "tax_form.pdf",
  "filePath": "/storage/abc123.pdf",
  "size": 240183, 
  "pagesCount": 5,
  "uploadedAt": ISODate("2026-01-18T...Z"),
  "versions": [
    { "version": 1, "filePath": "...v1.pdf", "timestamp": "...", "changes": "original upload" },
    { "version": 2, "filePath": "...v2.pdf", "timestamp": "...", "changes": "filled form fields" }
  ]
}


The versions array is optional. Alternatively, a separate DocumentVersion collection can track versions with fields: docId, versionNumber, filePath, timestamp, description. This is useful if documents have long histories or need easy rollback.

Job/Task Model: (Optional) If the app will handle long-running jobs (like a large compression task) asynchronously, we might have a collection for tasks such as compressions, merges, etc. Fields: userId, jobType (e.g. "compress", "merge"), inputFiles (list of file references), status ("pending", "running", "complete", "error"), resultFile (reference to output PDF if completed), createdAt, completedAt. This allows the front-end to poll or get updates on long tasks. For a simpler synchronous design, jobs may not be needed, and the back-end can process requests on the fly. However, storing a record of operations could help with analytics or allowing users to retrieve results later without reprocessing.

Additional Models: We could include a Session or Token blacklist model if we handle refresh tokens or want to revoke JWTs (not strictly required with JWT stateless auth unless implementing refresh token rotations). Also, if users can save signature images or stamps for reuse, a collection (or a field in User) can store those (either as a small image binary or as a file reference).

All schemas will be defined using Mongoose (if using it in Node) or built manually. Relationships are mostly by reference (storing IDs). We ensure indexes on important fields: e.g. unique index on username/email, index on ownerId in Documents for quick user document queries.

Class and Utility Breakdown (Backend)

We organize the Node/Express back-end into specialized service classes/modules and utility helpers for PDF operations and system functions:

PDFEditService (module or class): Handles applying user edits (text, images, annotations) to PDFs. Key methods: applyEdits(pdfBuffer, editsJson) -> Buffer which takes the original PDF (as Buffer or file path) and a JSON array of edits, and returns a new PDF Buffer. It uses a PDF library (pdf-lib or similar) to load the PDF and apply modifications. Internally, it might have helper methods like addText(page, text, x, y, font, size), addImage(page, imageBuffer, x, y, width, height), fillFormField(form, fieldName, value) etc. It will also handle flattening of the PDF after editing: if form fields were filled, flattening means making the field appearances part of the page content and removing the form field objects (so they can’t be edited further). This service ensures all edits are properly placed (translating coordinates from the front-end’s system to PDF coordinates) and that fonts or images are embedded as needed. The output is a modified PDF ready for download or storage.

PDFCompressService: Provides PDF compression functionality. Method: compressPDF(pdfBuffer, options) -> Buffer. The options may include toggles for lossless vs lossy compression and quality level. For lossless, the service can compress content streams and remove redundant objects: e.g. use Flate (zlib) to compress PDF streams if not already compressed, and remove unused objects or duplicate assets if possible. For lossy compression (to reduce size further), it will focus on images: find images in the PDF and downsample or recompress them at lower quality (e.g. convert to JPEG with a given quality). Because pdf-lib does not automatically compress existing images, one strategy is to extract each image’s data, compress it via an image library (like Sharp or Jimp), then replace the image XObject in the PDF. Alternatively, the service can render or recreate images at reduced resolution. It may also remove metadata and apply other PDF optimizations. This module could leverage external tools or libraries if needed – e.g. call Ghostscript under the hood with appropriate settings (such as -dPDFSETTINGS=/screen for high compression or /ebook for medium) to achieve significant size reduction (users have reported large PDF size drops using such settings). The service returns the compressed PDF bytes and can report the size savings.

PDFMergeService: Handles merging of multiple inputs into one PDF. In our case, the primary need is merging multiple images (JPG/PNG) into a single PDF. Method: mergeImagesToPDF([imageBuffers], options) -> Buffer. It creates a new PDF and for each image (in the order provided) adds a new page. Using a library like pdf-lib, it can embed each image and draw it to fill the page. Page dimensions can match the image’s dimensions (for a full-scale image per page), or we can standardize (e.g. all pages A4 size and images scaled to fit) depending on requirements. The service could also handle merging PDFs (if extended to support that), e.g. by loading PDFs and copying pages, but since the app’s focus is images to PDF, we’ll concentrate on that. Another related feature is merging PDFs with images (like appending an image-based page to a PDF), which can be done similarly by converting images to PDF pages and then using a PDF copy/append. The output is a single PDF containing all input images as sequential pages.

PDFConvertService: This can be a thin wrapper around the merge functionality specifically for converting a single image to PDF or a few images to PDF. If only one image is given, it simply creates a one-page PDF with that image. If multiple images, it could call the merge service. We separate it logically for clarity in the API (a /convert endpoint for images to PDF, and a /merge endpoint perhaps for merging files in general). Internally, it reuses code from PDFMergeService.

AuthService: Manages user authentication operations. Methods: registerUser(email, password), loginUser(email, password), verifyToken(token). On registration, it creates a new User in MongoDB with hashed password. On login, it verifies credentials (using bcrypt compare) and issues a signed JWT. JWT signing uses a secret key and includes user ID and perhaps a token expiration. The AuthService also provides middleware to protect routes: a function to verify the JWT from the Authorization header and attach the user info to the request. This could be implemented directly with jsonwebtoken library or using Passport.js JWT strategy. The JWT approach enables stateless auth, meaning no session is stored server-side; each request is verified via the token’s signature. We will use appropriate security practices (e.g. HttpOnly cookies for tokens or secure storage on client, and a refresh token mechanism if sessions need to persist beyond token expiry).

FileStorageService: Handles saving and retrieving files (PDFs, images). In a simple setup, the Node backend can accept file uploads (multipart form data) and save them to local disk (or a mounted volume). For scaling or cloud deployment, using DO Spaces (S3-compatible storage) via an SDK or the AWS S3 SDK is ideal. This service abstracts file I/O: e.g. saveFile(buffer, filename) -> filePath and getFile(filePath) -> buffer/stream. It might also handle generating unique file names or paths, and cleaning up old files if needed. If using GridFS in Mongo for file storage, this service would use the Mongo driver to store and fetch binaries. But typically, large PDF files are better in an object store than in Mongo documents.

Utility Modules: We will have various helper utilities:

ImageProcessor: If we need to resize or recompress images (for compression or if user-uploaded images need normalization), this will use libraries like Sharp. For example, compressImage(buffer, quality) -> buffer or resizeImage(buffer, maxWidth, maxHeight). This is used by PDFCompressService to downsample images, or by PDFMerge to ensure images fit page if needed.

PDFFormUtil: Helper to extract or map form field info. For instance, using pdf-lib’s pdfDoc.getForm() to get form fields and producing a list of field names/types to the front-end so the UI can present form inputs. Also helps with setting field values and flattening.

CoordinateUtil: Since PDF coordinate system (origin at bottom-left) differs from DOM canvas (top-left origin), this utility can convert coordinates. For example, given a PDF page height and an overlay’s DOM-based (x, y) from top-left, it computes the PDF-lib coordinates (x, pageHeight - y). This ensures what the user sees on screen corresponds to the correct placement when drawing on the PDF. It can also handle scaling differences if the PDF was zoomed on screen.

Validator: Basic input validation for APIs (e.g. ensure uploaded files are PDF or images as expected, edit JSON has required fields, etc.) to prevent bad data from causing errors or security issues.

ErrorHandler: A centralized error formatter for Express, to catch exceptions (especially from PDF processing) and return user-friendly error messages.

API Routes/Controllers: We will have Express route handlers that use the above services:

POST /api/register -> uses AuthService.registerUser.

POST /api/login -> uses AuthService.loginUser (returns JWT).

Auth middleware applied to below routes:

POST /api/upload -> uses FileStorageService to save an uploaded PDF (returns an ID or URL).

GET /api/document/:docId -> fetches a PDF by ID (if we allow fetching stored docs; could stream the file to the client or provide a signed URL).

POST /api/edit -> expects either a file upload or reference plus an edits JSON. Calls PDFEditService.applyEdits and returns the new PDF file (as attachment or as a stored doc reference). This can also update the Document model if we are saving the edited version.

POST /api/compress -> expects a PDF (file or reference) and compression settings. Uses PDFCompressService and returns the compressed PDF.

POST /api/merge -> for merging images, expects image files (maybe as a single multipart request with multiple files) or references to already uploaded images. Uses PDFMergeService to produce a merged PDF.

POST /api/convert -> similar to merge but for single image or a simpler endpoint (could be an alias for /merge in implementation).

These routes return the PDF result, typically setting the appropriate response headers (application/pdf content type). Alternatively, the server can store the result and return an ID that the front-end can use to download (this is useful if processing is async or if we want to allow later downloading from user’s account documents).

Each controller will parse inputs, call the service, handle errors (e.g. if PDF is corrupt or operation fails, send a 400/500 with error message). The separation into services keeps business logic out of the route definitions, improving maintainability.

Frontend Component Tree

The React front-end will be structured into pages and reusable components for a responsive, intuitive UI. Below is a proposed component hierarchy with key components and their roles:

App – Top-level component (could use React Router for navigation between pages). It manages global state (e.g. auth token, maybe a current document in context) and layout (e.g. a navigation bar).

AuthPage – Handles user Login and Registration. Contains <LoginForm> and <RegisterForm> components or toggles between them. These forms collect credentials and call the back-end auth APIs. On success (JWT received), the App can store the token (e.g. in memory or localStorage) and redirect to the main editor page.

DashboardPage (optional) – A landing after login, offering the user choices or listing their recent documents. It might show buttons: Edit a PDF, Compress a PDF, Merge Images to PDF, etc., each navigating to the respective tool page. It could also list previously saved docs with options to reopen or download.

EditorPage – The main PDF editor interface (for PDF editing like PDFfiller):

PDFViewer – A component that displays PDF pages. Likely wraps PDF.js functionality. For example, it might render each page as a <canvas> or use an <iframe> with PDF.js viewer. This component accepts a PDF file (or URL) as prop and renders all pages or the current page. It also might highlight form fields if any (PDF.js can render form elements, or we overlay inputs).

EditToolbar – A toolbar with editing controls: e.g. buttons "Add Text", "Add Signature", "Add Image", "Highlight Field", "Undo", "Save". When a mode is active (like Add Text), the next click on the PDFViewer will create a new overlay item.

PageCanvas / PageLayer – For each page rendered, we might have an overlay layer (absolutely positioned over the canvas) where interactive elements go. This could be a <div> that covers the canvas, where we insert editable elements (like contentEditable divs for text, or an <img> tag for an inserted image, positioned via CSS at the correct coordinates). Each of these overlay elements could be separate components:

TextOverlay – Represents a text box placed by the user. Possibly rendered as a draggable/resizable div with transparent background and text content. On creation, it may be focused so user can type. We capture its content and position.

ImageOverlay – Represents an image or signature placed. Could show the image with drag/resize handles. If the user is adding a signature drawn on the spot, a sub-component or a modal SignaturePad (using a canvas for freehand drawing) can be used to capture a signature image, which then becomes an ImageOverlay on the PDF.

FormFieldOverlay – (If handling interactive forms) Alternatively, we can place actual HTML inputs on top of PDF form field areas. However, PDF.js can render forms natively if enabled, in which case the user can directly type into them. Another approach is to read form field locations and overlay our own inputs. Either way, those inputs need to be captured into the edit payload. This component would sync an input’s value with a field name.

Sidebar / ThumbnailsPanel (optional) – A side panel showing PDF page thumbnails for navigation, especially if PDF has many pages. The user could click a thumbnail to jump pages.

PropertiesBar (optional) – When an overlay item is selected, a small properties toolbar could appear (to change font size, color of text, etc.). This is an enhancement for a richer editor. Initially, we might use default styles (e.g. black text, default font).

The EditorPage maintains state of all current overlays/edits (e.g. an array of edit objects in React state). It aligns with PDFViewer for coordinate system. On clicking “Save” or “Apply Edits”, it sends this state to the backend API.

CompressPage – Interface for PDF compression. Contains:

FilePicker (could be a reuse of a component) to select or upload a PDF file.

CompressionSettings – options like a toggle or dropdown for “Lossless” vs “Lossy”, and if lossy maybe a slider or presets (high/medium/low quality).

A CompressButton to submit. On click, calls /api/compress with the file (if not already uploaded, upload it) and selected settings.

After getting response (compressed file), show a download link or automatically download the file. Also display the size before/after and percentage reduction for user info.

(If the user is logged in and we want to allow saving, we could offer “Save to my documents” which would call an endpoint to store the result associated with the user.)

MergePage – Interface for merging images into PDF:

ImageUploader – a component allowing multiple file selection (e.g. a drag-and-drop area or a file input that accepts multiple images). As images are added, display them as thumbnails.

ThumbnailList – shows the list of selected images in order. Allow drag-and-drop reordering of thumbnails so the user can set the page order. Each thumbnail might have a delete button to remove it from the list.

Possibly an option for page size/orientation (e.g. “Match image sizes” vs “Fit to A4”).

MergeButton – on click, sends the images (perhaps the client can bundle them as FormData or first upload each and send references) to the /api/merge endpoint.

Once the merged PDF is returned, show a success message and download link. If quick, this can be done instantly; if it were slower, provide feedback/progress.

Navbar/Header – A top navigation bar present on all pages (except maybe Auth). It could show the app name/logo, and if user is logged in, their name and a logout button. Also maybe links to different tool pages (Edit, Compress, Merge).

Modal Components – e.g. SignatureModal containing a signature pad (canvas) and buttons to save/cancel, HelpDialog for user instructions, etc.

ProtectedRoute – if using React Router, a component to wrap routes that require auth (checks if JWT is present, otherwise redirect to login).

Component State & Props: The EditorPage will have to manage complex state (the positions and content of many overlay elements). Using React’s state is fine for moderate complexity; if it grows, we might introduce a state management library or context (for example, a context to provide the PDF info and a reducer to apply changes like adding/removing an overlay). However, to keep it simple, local state with useState/useReducer should suffice. Dragging and moving overlays might involve refs or libraries (like interact.js or using HTML5 Drag events) to update positions.

Third-Party Components/Libraries: We will leverage pdf.js for rendering PDF pages on <canvas> (to avoid building a PDF renderer from scratch). We may use a ready React component like react-pdf which internally uses pdf.js to display pages easily. For signatures, a library like react-signature-canvas could simplify capturing signatures as an image. We might also use UI component libraries (Material-UI, Ant Design, or Chakra UI) for ready-made styled components (buttons, modals, etc.), though that’s optional. Drag-and-drop for reordering images can use something like react-beautiful-dnd for a polished UX.

User Experience Considerations: The front-end will aim for a responsive design, so users can do basic edits even on tablets (though drawing signatures might be easier on touch screens). Provide clear feedback (spinners or progress bars) when a PDF operation is in progress (uploading or processing), since large PDFs might take a few seconds on the backend. Also ensure error messages from the API (e.g. “unsupported file type” or “PDF is encrypted, cannot edit”) are caught and displayed to the user.

PDF Editing Algorithm (Browser & Server Coordination)

Implementing a PDF editor like PDFfiller involves both client-side interaction and server-side PDF modification. Here’s the step-by-step algorithm and data flow for editing a PDF:

Loading and Rendering the PDF (Client-side): When a user selects a PDF to edit, the file is either directly opened in the browser using PDF.js or first uploaded to the server:

If the file is small, we could use PDF.js to load it directly from the file object (in-memory) for immediate display. For large files, we might upload it to the server and then use a URL to load in PDF.js (to reduce memory usage on the client). PDF.js will render each page on a canvas or SVG layer, giving a faithful visual of the PDF.

We initialize our overlay system by creating an overlay container for each page (an HTML layer over the canvas) to hold user-added elements. If the PDF has existing form fields, we detect those via PDF.js’s API or by a backend call to list form fields. These form fields can either be rendered by PDF.js (it has an option to render forms) or we overlay HTML inputs at their coordinates. For simplicity, leveraging PDF.js’s form rendering is ideal so the user can click and type directly into fields.

User Adds Edits (Client-side): The user can perform actions:

Add Text: User clicks “Add Text”, then clicks on the desired location on a page. We create a new <div contentEditable> at that position in the overlay. The user types their text. We allow basic formatting (maybe just plaintext or simple styling). When the user finishes (clicks outside or presses a “Done” button), we record this overlay’s content and position.

Add Signature/Image: User clicks “Add Signature”. This could open a SignaturePad modal where they draw a signature (which produces an image data URL), or allow uploading an image file (e.g. a PNG of their signature). Once obtained, we insert an <img> element on the overlay layer which the user can drag/resize. For images, similarly, if they choose to insert an image (like a stamp or photo), we insert and allow positioning. The image data is stored (likely as base64 string or as a file blob).

Fill Form Fields: If the PDF has interactive fields, the user can click on them (PDF.js might handle it natively). If not using PDF.js forms, we treat it like adding text: clicking a field region creates a text overlay or an input box. We might differentiate by marking it as a form fill (so we know to also set the actual PDF form field value, not just overlay text).

Other annotations: (Not explicitly listed in requirements, but PDFfiller-like might include checkmarks, shapes, etc.) These would be similar – e.g. a checkmark could be an image of a check or an SVG placed.

Every new overlay element is represented in an edits JSON structure kept in state. For example, an entry might look like:

{ "type": "text", "page": 2, "content": "Hello", "x": 100, "y": 150, "font": "Helvetica", "size": 14, "color": "#000000" }


or for an image:

{ "type": "image", "page": 1, "imageData": "<base64-string>", "x": 50, "y": 200, "width": 100, "height": 50 }


Coordinates (x, y) are relative to top-left of the page in the rendered view. Before sending to server, these will be converted to PDF coordinate space (where (0,0) is bottom-left). We also gather form field values similarly, e.g. { "type": "field", "fieldName": "Address", "value": "123 Main St" }.

We allow editing or deleting these overlays: e.g. clicking an existing text overlay focuses it for editing; a delete key or a small “x” button can remove it (which removes it from the JSON). The user can move them by dragging, which updates the x,y in real time.

Saving Edits (Client-side to Server): When the user clicks “Save” or “Finish Editing”:

If not already done, the original PDF is uploaded or referenced so the server has something to modify. We then send a request to the back-end, e.g. POST /api/edit with a payload containing either the original PDF file (if it wasn’t uploaded earlier) and the JSON of edits. If the file was already uploaded and we have an ID, we can just send the ID and the JSON. The JSON might look like:

{
  "docId": "<id or null>",
  "edits": [ {...}, {...}, ... ],
  "formFields": { "fieldName1": "value1", ... },
  "flatten": true
}


The flatten flag indicates we want the final PDF with all changes applied and non-editable (which we do, per requirement).

Applying Edits (Server-side): The back-end (PDFEditService) receives the payload:

Load the PDF. For example with pdf-lib: const pdfDoc = await PDFDocument.load(originalPdfBytes).

If form field values are provided and the PDF has AcroForm fields, we fill those first: for each field name in the payload, find the field in pdfDoc.getForm() (e.g. form.getTextField(name) or appropriate type) and set the value (field.setText("123 Main St"), field.check() for checkboxes, etc.). After setting all, call form.flatten() to embed them into content.

For each edit in the edits list:

Determine the target page: const page = pdfDoc.getPage(pageIndex) (pageIndex is one less than the 1-based page number from JSON).

If edit type is "text":

Choose a font. We can use a standard font included in PDF (pdf-lib’s StandardFonts like Helvetica or Times). Embed the font once (e.g. const font = await pdfDoc.embedFont(StandardFonts.Helvetica)) if not already.

Compute coordinates: The JSON’s x,y (from top-left in px) need conversion. If we know the rendered scale, we can map directly. Alternatively, we can store the PDF coordinates already if PDF.js can provide them. Assuming we convert: newY = page.getHeight() - y. If the page was scaled on screen, also adjust by scale ratio (e.g. if page is rendered at 72 DPI and PDF units are 72 per inch, it might be 1:1; otherwise calculate).

Draw text: page.drawText(edit.content, { x: newX, y: newY, font, size: edit.size || 14, color: rgb(0,0,0) }) (pdf-lib uses an RGB color object for color). We might need to split multiline text or handle wrapping (for simplicity, PDFfiller likely doesn’t wrap text boxes, it just creates a bigger text box).

If edit type is "image":

We take the image data (which could be a base64 string sent by client). Convert it to binary (Buffer.from(base64, 'base64')).

Embed image: const img = pdfDoc.embedPng(imageBytes) or embedJpg depending on format. This gives us an Image object we can draw.

Determine placement: pdf-lib draws images with their actual size (in PDF points) unless scaled. We have the desired width/height (if user resized) in the JSON (which should be translated to PDF points as well). Use page.drawImage(img, { x: newX, y: newY, width: edit.width, height: edit.height }). If width/height were not explicitly set, we can use the image’s natural size or a scaled value.

If edit type is a signature drawn, it’s essentially an image (likely a PNG with transparency). Handle same as image.

If the user simply filled form fields through our overlay rather than actual PDF fields, then those are just text edits located at field coordinates. That’s fine if we already handled actual form fields; if not, those overlay texts will serve as the “filled” appearance.

Other types: If we had checkmark or shape overlays, those could be handled by drawing vector shapes or using Wingdings font for a checkmark, etc. (Not explicitly required, so likely skip).

After applying all edits, ensure everything is flattened (at this point, we haven’t added new form fields, we’ve directly drawn content, so flattening mainly applied to existing fields). All our overlays are now part of the page content stream (text and images drawn on pages). We then finalize the PDF: e.g. const modifiedBytes = await pdfDoc.save().

Performance considerations: For large PDFs or many edits, this operation is in-memory but pdf-lib is quite efficient for moderate tasks. If needed, we could optimize by only loading and modifying pages that have edits (but since the user could edit anywhere, we typically process the whole doc). The images embedding will increase memory usage if images are large, but those are manageable unless huge photographs. We should also enforce some limits or optimizations (like if a user inserts a 10 MB image, perhaps downscale it if only meant to be a small signature).

Returning the Edited PDF (Server to Client): The server responds with the resulting PDF. If the request was an XHR, it might respond with binary data. The front-end can trigger a download: either by using a Blob URL or by the server sending a Content-Disposition header for direct download. For example, the server can set res.setHeader("Content-Type", "application/pdf") and res.setHeader("Content-Disposition", "attachment; filename=edited.pdf") and send the binary. Alternatively, the front-end could receive it as an ArrayBuffer via fetch and then create a Blob to download or preview.

If the user is logged in and the design is to keep the file, the server could also save this PDF in storage and update the Documents collection (creating a new version entry). The response can then also include metadata like a new document ID.

Client Download/Feedback: The browser triggers the file download or shows a success message with a link. The user can now view the filled/edited PDF. If we needed to show the result in-browser (e.g. a preview), we could use PDF.js to render the returned PDF bytes without requiring a download, but since the user likely wants to save or further use the PDF, a download is suitable.

Throughout this process, data consistency and error handling are important. For example, if the user tries to add text outside page bounds, we might clip or prevent it. If the server fails to process (perhaps due to an unsupported PDF feature), it should return an error, which the front-end will display (e.g. “Failed to apply edits: ...”).

The algorithm ensures the WYSIWYG experience on the front-end is translated accurately to the final PDF. PDF.js rendering and pdf-lib drawing use the same coordinate space units (1/72 inch points) by default, which simplifies alignment. After flattening, the output PDF will look just like the annotations the user made on screen, but all merged into the PDF content.

PDF Compression Algorithm

Compressing a PDF involves reducing its file size while preserving as much fidelity as possible. We offer two modes: lossless (no quality loss) and lossy (some quality sacrifice for smaller size). The algorithm is as follows:

Input: The user provides a PDF (already uploaded or as file data) and selects compression settings. These settings might be a simple “Lossless vs Lossy” toggle, or a slider/preset (e.g. Low, Medium, High compression corresponding to different image quality levels).

Processing (Server-side, PDFCompressService):
a. Load PDF: We load the PDF into a manipulation library (e.g. pdf-lib or an alternative if needed). If using pdf-lib, const pdfDoc = await PDFDocument.load(pdfBytes) gives us an in-memory PDF document.

b. Lossless Compression Steps: We aim to reduce size without losing information:

Compress content streams: PDF content streams (the encoded text/graphics instructions) can often be compressed using Flate (zlib). If not already compressed, we apply compression. In pdf-lib, there isn’t a direct function, but if using a different approach (or assembling output manually), we could ensure streams use /Filter /FlateDecode. In Python’s pypdf (for comparison), a similar step yields ~70% reduction on certain PDFs. In Node, we might leverage an existing library or post-process the saved PDF bytes to apply deflate compression to streams (this is an advanced step; an alternative is to call an external tool as below).

Remove redundancy: Ensure duplicate objects (like an image used multiple times) are not embedded multiple times. Some libraries automatically merge identical resources. If not, we would need to detect and remove duplicates. (This is complex to do manually; many PDF libraries handle it or there are specific tools for it. Since time is limited, we assume our library or an external optimizer can handle some of this.)

Remove embedded files or metadata: Sometimes PDFs have attachments or extensive metadata (XML, etc.). If not needed, strip them. For example, remove XMP metadata or digital signatures (which can be large) if the user doesn’t need them after editing.

These steps will not change content quality, only optimize representation.

c. Lossy Compression Steps: This primarily targets images in the PDF, which usually are the largest contributors to file size:

Image Recompression: For each image in the PDF (often PDFs store images as streams inside page resources), we extract the image data. With pdf-lib, we don’t have direct high-level access to all images easily, so one approach is to iterate through each page’s content, find XObject images. In absence of direct API, an alternate strategy:

Render images and recompress: We could take each image object and convert it to a normal image (e.g. use pdf-lib to get image bytes, or use a tool like Poppler’s pdfimages externally – but within Node, maybe not convenient).

If extraction is possible: after getting the image bytes, use an image library to reduce quality. For example, if an image is JPEG, re-encode it at a lower quality (e.g. 50-80%). If it’s PNG, consider converting to JPEG if acceptable (for photos) or compress the PNG (for graphics). Then replace the image in the PDF with the new compressed bytes. The pdf-lib library doesn’t directly “replace” image XObjects, but we can remove the original and add a new one, updating references (or simpler: create a new PDF copy page by page, drawing each page’s content manually and replacing images with new ones – effectively a reconstruct-and-compress).

Downsampling: If images have higher resolution than needed (e.g. 300 DPI images for printing, but the user is okay with 150 DPI), we can downsample by resizing the image dimensions smaller before re-embedding.

Color space optimization: Convert color images to a more efficient color space if possible (e.g. CMYK to RGB if no printing needed, or 16-bit to 8-bit).

Font subsetting (advanced): If fonts are embedded and are large, subsetting them to only the used characters saves space. This is complex and not directly supported by all libs, but worth noting as a manual step if using a tool that can.

Flatten transparencies: If the PDF has transparency layers (from Photoshop, etc.), flattening them can reduce complexity (though ghostscript usually handles that in its process).

We essentially create a new PDF output with these changes. An alternative approach is to utilize Ghostscript or similar under the hood for lossy compression: for example, using ghostscript’s pdfwrite device with -dPDFSETTINGS=/ebook or /screen will automatically downsample images to 150 DPI or 72 DPI and compress them with JPEG. This can be invoked via a child process from Node. Ghostscript’s presets (/screen, /ebook, /printer, /prepress) balance quality vs size. For instance, /ebook downsampling often shrinks PDF significantly with minor quality loss, as users have reported file size dropping from ~32MB to ~3.5MB with acceptable quality. We can expose these presets as options for the user (Low = screen, Medium = ebook, High = printer, etc.).

Another open-source option: use pdfcpu (a Go-based PDF toolkit) via command line, which has a compress function, or qpdf for linearization (though qpdf is more for optimization than compression).

d. Save Output: After performing the above, we finalize the PDF. If using a library, call its save function to get new bytes. If using an external tool, we read the output file bytes.

Output and Metrics: The service returns the compressed PDF. We can also compute original vs new size and include that in the response (for UI to display “Reduced from X MB to Y MB (Z% reduction)”). If the compression is extreme and something goes wrong (e.g. PDF becomes unreadable), we should catch that – but typically ghostscript or pdf-lib will produce a valid PDF or error out. We ensure to not apply lossy compression to a degree that the PDF becomes illegible; sensible defaults (like JPEG quality 75-85%) maintain good appearance while still cutting size. For lossless mode, since content is unchanged, we only expect moderate size reduction unless the PDF had a lot of redundant data.

Edge Cases: Encrypted PDFs cannot be easily processed unless decrypted first (our app might simply reject encrypted PDFs or require the user to provide a password which pdf-lib can use to decrypt if supported). Also, if a PDF is already very optimized (e.g. already low-quality images), our compression may have little effect – we should handle that gracefully (maybe inform user “file is already optimized”). If the PDF consists of only text and vector drawings, lossy compression won’t change anything (since there are no images), but lossless might still compress streams a bit. We should thus always allow the operation but results will vary.

In summary, the compression algorithm prioritizes image downsampling/compression and stream compression. Using proven tools or libraries can greatly simplify our implementation while leveraging their optimization algorithms. For instance, hooking Ghostscript internally for compression would fulfill the requirement by offering both lossless (just use -dPDFSETTINGS=/prepress for minimal loss) and lossy (use /screen or custom downsample settings) compression options, achieving results similar to Acrobat’s “Reduce PDF Size” feature. Our implementation will make these technical steps transparent to the user – they just select a compression level and get a smaller PDF in return.

Merging & Conversion Logic (Images to PDF)

The process to merge multiple images into a PDF, as well as to convert a single image to PDF, is straightforward and will be handled mostly on the server-side (with some client-side prep):

Image Selection (Client-side): The user selects multiple image files (JPEG, PNG, etc.) for merging. The front-end shows a preview list where they can reorder or remove images. This ordering is crucial as it determines the sequence of pages in the output PDF.

Uploading Images: Once the user is ready (clicks “Merge to PDF”), the images need to be sent to the server. If there are many or large images, we might choose to upload each image individually first (e.g. using concurrent AJAX uploads) and send references (file IDs) in the merge request. However, simpler is to submit a single form-data POST request to /api/merge containing all image files (most browsers support multiple file upload in one request). The back-end will receive those files (available in req.files if using multer, for example). If the user is logged in and might want to reuse these images or the result, we could also save the original images in storage, but it’s likely unnecessary – we can process on the fly.

Merge Processing (Server-side, PDFMergeService):

Create a new PDF document in memory (e.g. const pdfDoc = await PDFDocument.create() if using pdf-lib).

For each image in the order:

Read image bytes (the file content from the request). Determine the image type (we can detect from file extension or content header).

Embed the image in the PDF: for pdf-lib, use pdfDoc.embedJpg() or embedPng(). This returns an image object with properties like width and height in PDF points.

Decide on page dimensions. We have a few strategies:

Use the image’s own dimensions (in points). If the image is large (e.g. a photo 4000x3000 px at 72 DPI ~ 55x41 inches in PDF points), that might be excessive. We could scale it down to a reasonable page size. A common approach is to fit the image into a standard page size (like A4 or Letter) if it’s bigger, or use the image’s size if smaller. Since the requirement doesn’t specify, we might default to using image native size but capped at, say, A4 dimensions.

Alternatively, always use a standard page like A4 (595x842 points at 72 DPI) and scale the image to fit within it (maintaining aspect ratio, leaving blank margins if needed).

For simplicity, using image’s dimensions often is fine for merging images (each image becomes a full-bleed page). Let’s assume that: we get const { width, height } = embeddedImage.scale(1) which gives the pixel dimensions in points. Then we do const page = pdfDoc.addPage([width, height]).

Draw the image on the page: page.drawImage(embeddedImage, { x: 0, y: 0, width, height }) to cover the whole page with the image. (If we wanted margins or a specific scaling, we’d adjust x,y or width,height accordingly. The code snippet from LogRocket shows centering an image on a fixed page, but here we want full coverage.)

Repeat for all images, adding pages to the same pdfDoc. Each image gets its own page in the output PDF, in the chosen order.

After embedding all images, save the PDF: const pdfBytes = await pdfDoc.save(). The resulting PDF bytes now contain each image as a page.

If the operation is “Convert single image to PDF”, this logic is essentially the same but only one iteration. So we can reuse the merge function for one image as well (or have Convert call Merge under the hood with a single-item list).

Result Delivery: The backend returns the generated PDF bytes. The front-end triggers a download of the merged PDF. The filename could be something like “merged.pdf” or derived from e.g. the first image’s name + “.pdf”.

Memory and Format Considerations:

We should be mindful that embedding images will encode them into the PDF. pdf-lib will keep the original image data for JPEG (as it can embed JPEG directly without re-encoding) or will encode PNG data (possibly compressing it). The size of the output PDF will roughly be the sum of image sizes plus some overhead. We are essentially just packaging images, not compressing them (unless we explicitly choose to compress images here too). If needed, we could apply an image compression step here as well (e.g. if a user wants to merge many high-res images, we might downscale them slightly to keep PDF size reasonable). But since we have a separate compress tool, we assume merge prioritizes fidelity.

Both JPG and PNG are supported. For PNG (which might have transparency), pdf-lib will embed it likely as a Flate-encoded image with alpha. On a PDF page, a transparent PNG will just show as is (if page background is default white, it looks fine).

We should also consider orientation: if some images are landscape, their width > height. The page we create will match that, so some pages might be landscape orientation. That’s okay. Or we could rotate them within a standard portrait page, but matching the image’s natural orientation by page size is more straightforward.

Merging PDFs (extended): Although the main request is merging images, often PDF tools allow merging PDFs too. If we wanted to extend our app, we could implement mergePDFs easily with pdf-lib’s copyPages method to copy pages from source PDFs into a new PDF. It works similarly: load each PDF, copy its pages into the new document. This could be a bonus feature (e.g. allow the user to upload multiple PDFs and output a combined PDF). Our backend architecture and component design (MergePage) could accommodate that in the future by accepting PDFs as well as images. For now, we focus on images to PDF.

User Flow for Merge: After merging, the user gets the PDF. If logged in and if desired, we could save this PDF as a new Document in their library (with perhaps a list of source image names stored as metadata).

The merging and conversion operations are generally fast (only limited by image size and number). If someone merges, say, 50 images, we iterate 50 times – which is fine. We should guard against extremely large merges (maybe set a max like 100 images at once or a total size limit) to avoid exhausting memory or making user wait too long.

Authentication & User Flow

For user login and registration, we implement a standard JWT-based authentication system integrated with MongoDB. Below is the flow and key points:

Registration (Sign Up): On the front-end, the user fills a registration form (username/email, password). When submitted, the front-end calls POST /api/register with these details.
Server-side: The register controller will:

Validate the input (e.g. proper email format, password strength).

Check if a user with the same email/username exists (query MongoDB).

Hash the password using bcrypt (e.g. bcrypt.hash(password, saltRounds)).

Store a new user document in the Users collection with the hashed password.

Optionally, immediately create a JWT for the new user so they can be logged in without a separate login step. We generate a JWT token (e.g. using jsonwebtoken.sign({ userId: newUser._id }, JWT_SECRET, { expiresIn: '2h' })).

Return a success response, possibly including the JWT and basic user info (e.g. username) to the client.

Front-end: Receives success, stores the JWT (likely in localStorage or a cookie). Navigates to the main app interface (maybe Dashboard or Editor, depending on UX).

Login (Sign In): The user enters credentials on the login form. Front-end calls POST /api/login with email & password.
Server-side: The login controller will:

Find the user by email/username in MongoDB.

If not found or password incorrect (use bcrypt.compare(password, user.passwordHash)), respond with 401 Unauthorized.

If correct, generate a JWT token (with user ID and possibly other claims like roles if any). The token might be set to expire in a couple hours for security.

Respond with the JWT (and maybe user profile info).

Front-end: On success, store the JWT and proceed to the app. On failure, show an error message.

Token Storage & Usage: We will use JWTs for stateless authentication. This means the server doesn’t keep session data; the token itself, if valid, authenticates the user. We can store the token in localStorage for simplicity, which is common in many React apps. (Though as a security note, localStorage is vulnerable to XSS; a more secure approach is storing JWT in an HttpOnly cookie. That could be done by setting a cookie in the login response. However, that complicates deployment if front-end and back-end are on different domains due to CORS and cookie settings. For our scope, localStorage + Authorization header is acceptable, but we’ll caution to use secure practices in production.)

Authenticated Requests: For any API call that requires a logged-in user (like uploading a document, or performing an edit, compress, etc. which we want to tie to a user account), the front-end will include the JWT. Typically, in Axios or fetch, we add Authorization: Bearer <token> header.
Server-side middleware: We have an authMiddleware that runs on protected routes. This middleware:

Reads the Authorization header, verify the token using the same secret (jsonwebtoken.verify(token, JWT_SECRET)).

If verification fails or header missing, respond 401.

If succeeds, attach the decoded token info (e.g. req.user = { id: ..., ... }) and call next() to proceed to the actual handler.
This way, inside our route handlers, we know the request is authenticated and we can use req.user.id to query or create data specific to that user.

Logout: Since JWTs are stateless, “logout” on the front-end is simply removing the token (and possibly informing server if we maintained a token blacklist, but we aren’t here). So we’ll have a logout function in front-end that clears localStorage and resets app state. On the server, we might not need any specific logout endpoint. (If we implemented refresh tokens or token invalidation, we’d store those and need an endpoint to revoke, but that’s beyond a basic implementation.)

Session Persistence: The JWT will keep the user logged in until it expires. We might set a reasonable expiry (e.g. 2 hours or 1 day) and possibly implement refresh tokens to allow staying logged in. For simplicity, we can also set a long expiration (like a few days) if we want a “remember me”-like experience, or rely on the user re-login once expired.

Password Security: We use bcrypt with a salt (which bcrypt generates internally) to hash passwords. In the DB, we store only the hash and salt (bcrypt combines them). On login, bcrypt.compare takes care of salting and comparing. This ensures we never expose raw passwords. We also enforce HTTPS in production so credentials and tokens are not sniffed.

MongoDB and Mongoose: We likely use Mongoose ODM to define the User schema and handle validations (like unique email). Alternatively, use Mongo client directly. Mongoose can simplify hashing via pre-save hooks, but doing it explicitly as above is fine.

User Authorization: Our app isn’t complex in roles (maybe all users have same role). But if needed, we could include a role field in User (e.g. 'admin' vs 'user'). The JWT could carry that. Then the auth middleware or route handlers can authorize certain actions (for example, only allow GET /api/document/:id if the doc’s ownerId matches req.user.id unless an admin). We will enforce ownership: any time a logged-in user requests a resource, we verify in the DB that it belongs to them. For instance, if user A tries to fetch user B’s document by ID, the query Document.findOne({ _id: id, ownerId: req.user.id }) will return null, and we respond 404 or 403 accordingly.

Integration with Front-end: The React app will likely use a global state or context to store the current user’s login state. On successful login/register, it stores token and maybe user name. For each API call, we attach the token. We also handle the case of token expiration: if any API call returns 401 due to token expiry, we can redirect to login (or attempt silent refresh if we had refresh tokens).

Lifecycle Summary: A typical user session:

New user registers -> token received -> app sets isAuthenticated=true.

User uses editor: any file they upload or edit is tagged with their userId in the DB. The JWT ensures the back-end knows who is making the request.

If user refreshes the SPA, we check localStorage for a token and validate it (maybe by calling a /api/me endpoint or just trusting it until an API says invalid) – if valid, keep them logged in.

User logs out -> token cleared -> they must log in again to access protected routes.

Using JWT with MongoDB is a proven approach for modern web apps because it avoids server-side session storage and scales easily. Our implementation will follow best practices like using HTTPS, a strong secret key for signing, and perhaps rotating the secret or supporting refresh tokens for long-lived sessions (optional if needed). The combination of JWT and MongoDB will provide a robust and secure auth system for our PDF editor, ensuring only logged-in users can access their documents and perform operations.

PDF Libraries and Tools Considerations

Choosing the right libraries is crucial for implementing the above features efficiently:

PDF Rendering (Front-end): We will use Mozilla PDF.js (via the react-pdf wrapper or directly) to render PDF pages in the browser. PDF.js is open-source and well-supported, handling even complex PDFs for viewing. If more advanced viewer features are needed (annotations, form filling UI), we could consider commercial libraries like PDF.js Express (a commercial extension of PDF.js for forms/annotations), PDFTron WebViewer, or PSPDFKit Web. However, these can be expensive; our approach with PDF.js plus custom overlays can achieve the needed functionality without licensing costs.

PDF Manipulation (Back-end): pdf-lib is a strong open-source choice, as it supports creating and modifying PDFs in Node and browser. We’ve referenced it for adding text, images, merging pages, and handling forms (it supports reading/filling forms and flattening). The examples show it can add text at precise coordinates and embed images. We’ll likely use pdf-lib for editing, merging, and creation tasks.

Alternative open-source libraries: PDFKit (good for generating PDFs from scratch, less so for editing existing ones), HummusJS (a Node PDF library that could edit existing PDFs and was quite powerful, but it’s no longer well-maintained). pdf-lib has the advantage of running in both Node and browser if needed, and has no external dependencies. If we needed to do extremely complex operations (like content parsing or rearranging), we might consider a combination of libraries or a lower-level tool.

If the project requirements grow (e.g. needing OCR, very high performance, or rendering on server), a commercial library like PDFTron SDK, Foxit PDF SDK, or ActivePDF could be considered. These have built-in methods for everything (form fill, flatten, compress, convert) and are highly optimized, at the cost of a license. For instance, PDFTron’s Node SDK can directly compress PDFs and handle form filling with a few calls. Our plan aims to avoid these costs by using open-source where possible.

Image Processing: For compression and perhaps image conversion, using Sharp (a high-performance image library in Node) is advisable. Sharp can decode images, resize, and re-encode JPEG/PNG efficiently. We can use it to downsample images inside PDFs (by extracting and recompressing, if we manage extraction) or to preprocess images before embedding (in merge or when user uploads a very large image for a small signature – we could resize it down to a reasonable size to save space and processing).

Ghostscript or External Tools: As mentioned in compression, Ghostscript is a battle-tested tool for PDF optimization. While it’s not a Node library, we can call it via command line. If deployment allows installing Ghostscript on the server, our PDFCompressService could detect if ghostscript is available and use it for heavy-duty compression (especially for lossy). For example, using the command gs -sDEVICE=pdfwrite -dPDFSETTINGS=/ebook -dNOPAUSE -dBATCH -sOutputFile=output.pdf input.pdf will significantly reduce size by downsampling images to ~150 DPI and compressing them. This approach was shown to reduce a 11.8 MB PDF to 3.5 MB without quality loss in content other than images. We would use ghostscript’s presets or even fine-tune parameters (there are flags to set image downsample resolution and quality exactly). Ghostscript is open-source (AGPL license) which might impose some sharing requirements on our app if we distribute it, but if it’s solely server-side, it’s usually acceptable.

Form Filling: pdf-lib supports form filling. If that didn’t suffice, another open library is pdf-fill-form (NPM) which can fill AcroForm fields using pdftk in the background, or pdftk itself (a command-line tool) for filling and flattening. But since pdf-lib can handle it in-memory, we’ll stick to that for simplicity.

Merging PDFs: pdf-lib’s copyPages is effective for merging PDFs. For images to PDF, pdf-lib and PDFKit are both capable. We cited pdf-lib usage for image to PDF above. PDFKit could be used if we wanted to stream output (pdf-lib generates whole file in memory, whereas PDFKit can stream output as it generates, which is memory efficient for extremely large outputs). For our scale, pdf-lib is fine.

Annotation/Editing on Frontend: If we find implementing the overlay system from scratch too time-consuming, an alternative is to integrate an existing annotation library. For example, PDF.js Express (by Apryse) or PSPDFKit’s web component provide UI for adding text and signatures out of the box. They essentially do what we planned – overlay divs or canvas drawings – but are pre-built. However, they require a license (PDF.js Express has a free tier for development but not sure for production). Given this is an implementation plan focusing on custom build, we assume we’ll implement the needed parts ourselves.

In conclusion, the technology stack will use React + PDF.js on the front-end for an interactive UI, Node.js + pdf-lib + supporting libraries on the back-end for PDF manipulation, and MongoDB for data. This combination is entirely JavaScript/TypeScript, leveraging well-supported open-source projects, and is sufficient to achieve the PDFfiller-like functionality along with compression, merge, and conversion features. The design outlined above ensures a maintainable separation of concerns, scalability for handling files, and a smooth user experience for editing PDFs online.

Sources:

Joseph Mawa. Managing PDFs in Node with pdf-lib – demonstrates using pdf-lib to add text and images to PDFs and to merge documents.

pdf-lib Documentation – shows support for form filling and flattening (making filled fields part of the PDF content).

PyPDF User Guide – discusses techniques for reducing PDF size, such as recompressing images and deflating content streams.

Opzozi. Building a PDF Merger/Editor with React (client-side) – notes the use of React with pdf-lib for PDF manipulation and PDF.js for rendering.

W3Schools. Express.js JWT Authentication with MongoDB – outlines using JWT for stateless auth and storing hashed passwords in MongoDB for secure user login.

AskUbuntu Thread – provides examples of using Ghostscript (ps2pdf and gs commands) to compress PDFs with different quality settings



---

## TASK LIST FOR RALPHY

### PHASE 0 – FOUNDATIONS (PROJECT SETUP)

- [x] Initialize mono-repo with frontend and backend directories
- [x] Configure ESLint and Prettier for frontend and backend
- [x] Setup TypeScript for both frontend and backend
- [x] Create environment variables configuration (.env files)
- [x] Setup basic CI pipeline (build + test)

### PHASE 1 – AUTH & USER SYSTEM (Backend)

- [x] Create User schema in MongoDB with email, passwordHash, createdAt fields
- [x] Implement password hashing with bcrypt in AuthService
- [x] Create JWT issue and verify middleware
- [x] Implement AuthService with registerUser and loginUser methods
- [x] Create protected route middleware (authenticateJWT)
- [x] Create POST /api/auth/register endpoint
- [x] Create POST /api/auth/login endpoint
- [x] Create GET /api/auth/me endpoint

### PHASE 1 – AUTH & USER SYSTEM (Frontend)

- [x] Create Login page component with form
- [x] Create Register page component with form
- [x] Implement JWT storage (localStorage or cookie)
- [x] Create ProtectedRoute component for route guarding

### PHASE 2 – FILE STORAGE & DOCUMENT MODEL

- [x] Create file upload endpoint for PDF and images
- [x] Implement FileStorageService with saveFile, getFile, deleteFile methods
- [x] Create Document model in MongoDB
- [ ] Implement document ownership enforcement
- [ ] Create DocumentService with createDocument and getUserDocuments methods
- [ ] Create DocumentVersion model (optional for versioning)

### PHASE 3 – PDF VIEWER (Frontend)

- [ ] Integrate PDF.js library
- [ ] Create PdfViewer component that renders pages to canvas
- [ ] Implement page navigation (next/prev/go to page)
- [ ] Implement zoom and scale support
- [ ] Create PdfPageCanvas component
- [ ] Create PdfPageOverlay component
- [ ] Create usePdfLoader hook
- [ ] Create usePdfRenderer hook

### PHASE 4 – PDF EDITOR OVERLAY SYSTEM (Frontend)

- [ ] Create overlay layer per page for editing
- [ ] Implement draggable text boxes with TextOverlay component
- [ ] Implement image and signature placement with ImageOverlay component
- [ ] Implement delete, move, and resize functionality for overlays
- [ ] Maintain edit state as JSON array
- [ ] Create EditorPage component
- [ ] Create EditorToolbar component with Add Text, Add Signature, Add Image buttons
- [ ] Create SignatureOverlay component

### PHASE 4 – COORDINATE CONVERSION

- [ ] Create CoordinateUtil with domToPdf function (x, y, pageHeight, scale)
- [ ] Implement coordinate conversion formula: pdfY = pageHeight - (domY + height)

### PHASE 4 – PDF EDIT ENGINE (Backend)

- [ ] Create PDFEditService with applyEdits method
- [ ] Implement drawText method for text overlays
- [ ] Implement drawImage method for images and signatures
- [ ] Implement form field filling (AcroForm support)
- [ ] Implement PDF flattening
- [ ] Create POST /api/pdf/edit endpoint

### PHASE 5 – PDF COMPRESSION

- [ ] Implement lossless compression in PDFCompressService
- [ ] Implement lossy compression with image downsampling
- [ ] Implement metadata removal
- [ ] Optional: Integrate Ghostscript for advanced compression
- [ ] Create POST /api/pdf/compress endpoint

### PHASE 6 – MERGE IMAGES TO PDF

- [ ] Create multi-image upload component
- [ ] Implement drag and reorder for images
- [ ] Create PDFMergeService with mergeImages method
- [ ] Create POST /api/pdf/merge-images endpoint

### PHASE 7 – CONVERT IMAGE TO PDF

- [ ] Create PDFConvertService with imageToPdf method
- [ ] Support JPG to PDF conversion
- [ ] Support PNG to PDF conversion
- [ ] Create POST /api/pdf/convert endpoint

### PHASE 8 – JOB SYSTEM (Optional)

- [ ] Create async job queue for long-running operations
- [ ] Implement job status tracking
- [ ] Create polling endpoint for job status

### PHASE 9 – TESTING

- [ ] Write unit tests for CoordinateUtil math
- [ ] Write unit tests for Edit JSON validation
- [ ] Write unit tests for compression output size
- [ ] Write integration tests for upload, edit, download flow
- [ ] Write integration tests for merge and download flow
- [ ] Write integration tests for compress and size reduction
- [ ] Write E2E tests for login, edit, export flow
- [ ] Write E2E tests for mobile editor sanity

---

## FILE STRUCTURE REFERENCE

### Backend
```
backend/
├── src/
│   ├── controllers/
│   ├── services/
│   │   ├── PDFEditService.ts
│   │   ├── PDFCompressService.ts
│   │   ├── PDFMergeService.ts
│   │   ├── PDFConvertService.ts
│   │   └── FileStorageService.ts
│   ├── models/
│   ├── middleware/
│   ├── utils/
│   └── routes/
```

### Frontend
```
frontend/
├── src/
│   ├── pages/
│   ├── components/
│   │   ├── PdfViewer/
│   │   ├── Editor/
│   │   ├── Toolbar/
│   │   └── Modals/
│   ├── store/
│   ├── utils/
│   └── api/
```
