import React from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: { box: 'w-8 h-8', icon: 'w-4 h-4', text: 'text-xl' },
  md: { box: 'w-9 h-9', icon: 'w-5 h-5', text: 'text-2xl' },
  lg: { box: 'w-11 h-11', icon: 'w-6 h-6', text: 'text-3xl' },
  xl: { box: 'w-14 h-14', icon: 'w-8 h-8', text: 'text-4xl' },
};

export default function Logo({ size = 'md', to, className }) {
  const s = SIZES[size] || SIZES.md;
  const content = (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className={cn(s.box, 'rounded-lg bg-[#171a21] flex items-center justify-center')}>
        <FileText className={cn(s.icon, 'text-white')} strokeWidth={2.5} />
      </div>
      <span className={cn(s.text, 'font-bold tracking-tight leading-none')}>
        <span className="text-[#171a21]">Billapp</span>
        <span className="text-[#5850ec]">.de</span>
      </span>
    </div>
  );
  if (to) {
    return <Link to={to} className="inline-flex">{content}</Link>;
  }
  return content;
}