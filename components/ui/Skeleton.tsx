import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
}

export default function Skeleton({ className }: SkeletonProps) {
  return (
    <span className={cn('block animate-pulse rounded-lg bg-line', className)} />
  );
}
