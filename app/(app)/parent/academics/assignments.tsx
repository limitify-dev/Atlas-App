import React from 'react';
import { ParentAcademicResourceScreen } from '@/components/parent/ParentAcademicResourceScreen';
import { academicsService } from '@/api/services/academics.service';

export default function ParentAssignmentsScreen() {
  return (
    <ParentAcademicResourceScreen
      title="Assignments"
      subtitle="Class assignments and due dates"
      queryKey="assignments"
      icon="book-outline"
      fetcher={() => academicsService.getAssignments({ limit: 100 })}
      emptyTitle="No assignments yet"
      emptyDescription="Assignments created by teachers will appear here with their due dates."
    />
  );
}

