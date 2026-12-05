import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useLoadUsersEffect } from '../../src/useEffects/useAuthEffects';
import { db } from '../../src/storage/database';

jest.mock('../../src/storage/database', () => ({
  db: { getUsers: jest.fn() }
}));

describe('useLoadUsersEffect', () => {
  let root: Root;
  let container: HTMLDivElement;
  const getUsers = db.getUsers as jest.Mock;

  beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => act(() => root.unmount()));

  const mount = (setUsers: jest.Mock, setLoaded?: jest.Mock) => {
    function Harness() {
      useLoadUsersEffect(setUsers, setLoaded);
      return null;
    }
    act(() => root.render(React.createElement(Harness)));
  };

  it('loads stored users before marking the initial load complete', () => {
    const users = { u1: { id: 'u1' } };
    const calls: string[] = [];
    getUsers.mockReturnValue(users);
    const setUsers = jest.fn(() => calls.push('users'));
    const setLoaded = jest.fn(() => calls.push('loaded'));
    mount(setUsers, setLoaded);
    expect(getUsers).toHaveBeenCalledTimes(1);
    expect(setUsers).toHaveBeenCalledWith(users);
    expect(setLoaded).toHaveBeenCalledWith(true);
    expect(calls).toEqual(['users', 'loaded']);
  });

  it('does not require a setUsersLoaded callback', () => {
    getUsers.mockReturnValue({});
    const setUsers = jest.fn();
    expect(() => mount(setUsers)).not.toThrow();
    expect(setUsers).toHaveBeenCalledWith({});
  });
});
