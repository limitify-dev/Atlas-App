import { apiClient } from '../client';
import { API_ENDPOINTS } from '../config';
import { CreateFeedbackRequest } from '@/types/api';

export class FeedbackService {
  static async submitFeedback(data: CreateFeedbackRequest): Promise<void> {
    await apiClient.post(API_ENDPOINTS.feedback.base, data);
  }
}
