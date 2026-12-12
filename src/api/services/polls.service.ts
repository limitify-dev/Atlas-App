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

export interface CreatePollInput {
  question: string;
  /** 2–6 option labels. */
  options: string[];
  audience?: string;
  allowMultiple?: boolean;
  /** ISO date; poll auto-closes after this. */
  expiresAt?: string;
  status?: 'ACTIVE' | 'DRAFT';
}

export const pollsService = {
  /** Active polls the current user (parent) may vote on. */
  async getMyPolls() {
    return apiClient.get<PollApi[]>('/polls/my');
  },

  /** All polls (author view) — optionally filtered by status. */
  async getPolls(params?: { status?: 'ACTIVE' | 'CLOSED' | 'DRAFT'; audience?: string }) {
    return apiClient.get<PollApi[]>('/polls', params);
  },

  /** Live tallies for one poll. */
  async getResults(pollId: string) {
    return apiClient.get<PollApi>(`/polls/${pollId}/results`);
  },

  /** Cast (or change) a vote; returns the poll's updated tallies. */
  async vote(pollId: string, optionIds: string[]) {
    return apiClient.post<PollApi>(`/polls/${pollId}/vote`, { optionIds });
  },

  /** Create a poll (admins / teachers). */
  async create(input: CreatePollInput) {
    return apiClient.post<PollApi>('/polls', input);
  },

  /** Close voting on a poll. */
  async close(pollId: string) {
    return apiClient.patch<PollApi>(`/polls/${pollId}/close`);
  },

  async remove(pollId: string) {
    return apiClient.delete(`/polls/${pollId}`);
  },
};
