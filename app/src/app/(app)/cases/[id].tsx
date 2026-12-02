import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Workspace } from '@/components/Workspace';

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const n = Number(id);
  return <Workspace id={Number.isFinite(n) && n > 0 ? n : null} />;
}
