export type UserRole = "visitor" | "user" | "professional";

export type ApiUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "professional";
  city: string;
  avatarUrl: string | null;
  preferences: string[];
  professionalProfile: {
    id: string;
    businessName: string;
    category: string;
  } | null;
  isAdmin?: boolean;
};

export type AuthSession = {
  token: string;
  user: ApiUser;
};