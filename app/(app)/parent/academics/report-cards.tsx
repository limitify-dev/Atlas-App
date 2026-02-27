import React from 'react';
import { ParentAcademicResourceScreen } from '@/components/parent/ParentAcademicResourceScreen';
import { academicsService } from '@/api/services/academics.service';

export default function ParentReportCardsScreen() {
  return (
    <ParentAcademicResourceScreen
      title="Report Cards"
      subtitle="Term reports and overall performance"
      queryKey="report-cards"
      icon="document-text-outline"
      fetcher={() => academicsService.getReportCards({ limit: 100 })}
      emptyTitle="No report cards yet"
      emptyDescription="Report cards will be available here as soon as they are published."
    />
  );
}

