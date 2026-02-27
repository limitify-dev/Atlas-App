import React from 'react';
import { ParentAcademicResourceScreen } from '@/components/parent/ParentAcademicResourceScreen';
import { academicsService } from '@/api/services/academics.service';

export default function ParentExamScheduleScreen() {
  return (
    <ParentAcademicResourceScreen
      title="Exam Schedule"
      subtitle="Upcoming tests and assessments"
      queryKey="exam-schedule"
      icon="calendar-outline"
      fetcher={() => academicsService.getExamSchedule({ limit: 100 })}
      emptyTitle="No exam schedule yet"
      emptyDescription="When the school publishes exams, they will appear here automatically."
    />
  );
}

