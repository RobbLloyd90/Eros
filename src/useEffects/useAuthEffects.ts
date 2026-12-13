import { useEffect } from 'react';
import { db } from '../storage/database';
import type { UserProfile } from '../types';

export function useLoadUsersEffect(
  setUsers: React.Dispatch<React.SetStateAction<Record<string, UserProfile>>>,
  setUsersLoaded?: React.Dispatch<React.SetStateAction<boolean>>
) {
  useEffect(() => {
    setUsers(db.getUsers());
    setUsersLoaded?.(true);
  }, [setUsers, setUsersLoaded]);
}
