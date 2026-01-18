import axios, { AxiosError } from 'axios';
import { env } from '../config';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: string;
    email: string;
  };
  token: string;
}

export interface ApiError {
  error: string;
}

export async function loginUser(credentials: LoginCredentials): Promise<LoginResponse> {
  try {
    const response = await axios.post<LoginResponse>(`${env.apiUrl}/auth/login`, credentials);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError && error.response) {
      const apiError = error.response.data as ApiError;
      throw new Error(apiError.error || 'Login failed');
    }
    throw new Error('Network error. Please try again.');
  }
}
