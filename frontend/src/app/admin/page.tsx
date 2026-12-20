'use client';

import { Suspense } from 'react';
import { App } from '../../App';

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F7F3]" />}>
      <App initialTab="admin" />
    </Suspense>
  );
}
