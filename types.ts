
import React from 'react';

export type TaskStatus = 'YET' | 'PENDING' | 'DONE';
export type UserRole = 'admin' | 'moderator' | 'user';

export interface Post {
  id: string;
  title: string;
  category_id?: string;
  visibility: string;
  is_published: boolean;
  cover_image?: string;
  created_at: string;
  updated_at: string;
}

export interface PostBlock {
  id: string;
  post_id: string;
  type: string;
  data: any; // Primary content storage as JSONB
  order: number;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  icon_name: string;
  cover_image?: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskMetadata {
  id: string;
  title: string;
  description: string;
  due_date_offset_days: number;
  display_order: number;
  is_active: boolean;
  requires_pending: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  auth_user_id: string;
  full_name: string;
  city: string;
  email?: string;
  phone_number?: string;
  has_contract: boolean;
  travel_date?: string;
  schedule?: any;
  schedule_updated_at?: string;
  push_token?: string;
  created_at: string;
}

export interface UserTask {
  id: string;
  auth_user_id: string;
  task_metadata_id: string;
  due_date: string;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
  tasks_metadata?: TaskMetadata;
  users?: User;
}

export interface UserContainer {
  id: number;
  user: string;
  container_id_per_user: string;
  items_ready: string | null;
  items_paid: string | null;
  items_in_garage: string | null;
  items_on_container: string | null;
  container_sent: string | null;
  container_arrive: string | null;
  created_at?: string;
}
