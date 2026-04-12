
import { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient';
import { Post, Category, TaskMetadata, User, UserTask } from './types';

interface QueryState<T> {
  data: T[];
  loading: boolean;
  error: string | null;
}

export function usePosts() {
  const [state, setState] = useState<QueryState<Post>>({ data: [], loading: true, error: null });

  const fetchPosts = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const { data, error } = await supabase.from('posts').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setState({ data: data || [], loading: false, error: null });
    } catch (err: any) {
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setState({ data: [], loading: false, error: message });
    }
  }, []);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);
  return { ...state, refresh: fetchPosts };
}

export function useCategories() {
  const [state, setState] = useState<QueryState<Category>>({ data: [], loading: true, error: null });

  const fetchCategories = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const { data, error } = await supabase.from('categories').select('*').order('name');
      if (error) throw error;
      setState({ data: data || [], loading: false, error: null });
    } catch (err: any) {
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setState({ data: [], loading: false, error: message });
    }
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);
  return { ...state, refresh: fetchCategories };
}

export function useTasksMetadata() {
  const [state, setState] = useState<QueryState<TaskMetadata>>({ data: [], loading: true, error: null });

  const fetchTasks = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const { data, error } = await supabase.from('tasks_metadata').select('*').order('display_order', { ascending: true });
      if (error) throw error;
      setState({ data: data || [], loading: false, error: null });
    } catch (err: any) {
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setState({ data: [], loading: false, error: message });
    }
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);
  return { ...state, refresh: fetchTasks };
}

export function useUsers() {
  const [state, setState] = useState<QueryState<User>>({ data: [], loading: true, error: null });

  const fetchUsers = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const { data, error } = await supabase.from('users').select('*').order('full_name');
      if (error) throw error;
      setState({ data: data || [], loading: false, error: null });
    } catch (err: any) {
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setState({ data: [], loading: false, error: message });
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  return { ...state, refresh: fetchUsers };
}

export function useUserTasks() {
  const [state, setState] = useState<QueryState<UserTask>>({ data: [], loading: true, error: null });

  const fetchUserTasks = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const { data, error } = await supabase
        .from('user_tasks')
        .select(`
          *,
          users (auth_user_id, full_name, city, email),
          tasks_metadata (title, requires_pending, description)
        `)
        .order('due_date', { ascending: true });
      if (error) throw error;
      setState({ data: data || [], loading: false, error: null });
    } catch (err: any) {
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setState({ data: [], loading: false, error: message });
    }
  }, []);

  useEffect(() => { fetchUserTasks(); }, [fetchUserTasks]);
  return { ...state, refresh: fetchUserTasks };
}
