import React from 'react';
import { ParentAcademicResourceScreen } from '@/components/parent/ParentAcademicResourceScreen';
import { academicsService } from '@/api/services/academics.service';

export default function ParentAwardsScreen() {
  return (
    <ParentAcademicResourceScreen
      title="Awards"
      subtitle="Achievements and recognitions"
      queryKey="awards"
      icon="medal-outline"
      fetcher={(filters) =>
        academicsService.getAwards({
          limit: 100,
          studentId: filters?.studentId,
          term: filters?.term,
        })
      }
      emptyTitle="No awards published yet"
      emptyDescription="Student awards and recognitions will show up here when available."
    />
  );
}
