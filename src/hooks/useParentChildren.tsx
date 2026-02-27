import { useQuery } from '@tanstack/react-query';
import { parentService } from '@/api/services/parent.service';

export function useParentChildren() {
  return useQuery({
    queryKey: ['parent', 'children'],
    queryFn: async () => {
      const children = await parentService.getMyChildren();
      return children;
    },
  });
}
