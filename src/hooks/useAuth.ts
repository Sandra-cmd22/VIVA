import { useCallback, useEffect, useState } from "react";
import * as authApi from "../api/auth";
import { fetchMe } from "../api/auth";
import { getToken, setToken } from "../api/client";
import type { ApiUser, UserRole } from "../types/user";

export function useAuth() {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);

  const role: UserRole = !user ? "visitor" : user.role;

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { user: me } = await fetchMe();
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const applySession = useCallback((token: string, nextUser: ApiUser) => {
    setToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await authApi.login(email, password);
      applySession(session.token, session.user);
      return session.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (input: authApi.RegisterInput) => {
      const session = await authApi.register(input);
      applySession(session.token, session.user);
      return session.user;
    },
    [applySession],
  );

  const loginGoogle = useCallback(
    async (credential: string) => {
      const session = await authApi.loginWithGoogle(credential);
      applySession(session.token, session.user);
      return session.user;
    },
    [applySession],
  );

  const updateProfile = useCallback(async (body: Parameters<typeof authApi.patchMe>[0]) => {
    const { user: updated } = await authApi.patchMe(body);
    setUser(updated);
    return updated;
  }, []);

  const setAvatar = useCallback(async (file: File) => {
    const { user: updated } = await authApi.uploadAvatar(file);
    setUser(updated);
    return updated;
  }, []);

  const removeAvatar = useCallback(async () => {
    const { user: updated } = await authApi.deleteAvatar();
    setUser(updated);
    return updated;
  }, []);

  return {
    user,
    role,
    loading,
    login,
    loginGoogle,
    register,
    logout,
    refresh,
    updateProfile,
    setAvatar,
    removeAvatar,
  };
}