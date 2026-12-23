"use client";

import { ListPagination } from '@/app/components/list-pagination';
import type { ComponentProps } from 'react';

export function SearchPagination(props: Omit<ComponentProps<typeof ListPagination>, 'label' | 'className' | 'showLoading'>) {
  return <ListPagination {...props} label="ผลค้นหาหนังสือ" className="search-pagination" />;
}
