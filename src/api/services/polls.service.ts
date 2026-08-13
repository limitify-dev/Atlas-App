import { apiClient } from '../client';

export interface PollOptionApi {
  id: string;
  label: string;
  order: number;
  votes: number;
}

export interface PollApi {
  id: string;
  question: string;
  audience: string;
  status: 'ACTIVE' | 'CLOSED' | 'DRAFT';
  allowMultiple: boolean;
  publishedAt: string;
  expiresAt?: string | null;
  options: PollOptionApi[];
  totalVotes: number;
  myOptionIds?: string[];
  hasVoted?: boolean;
}

export const pollsService = {
  /** Active polls the current user (parent) may vote on. */
  async getMyPolls() {
    return apiClient.get<PollApi[]>('/polls/my');
  },

  /** Cast (or change) a vote; returns the poll's updated tallies. */
  async vote(pollId: string, optionIds: string[]) {
    return apiClient.post<PollApi>(`/polls/${pollId}/vote`, { optionIds });
  },
};
