import { ChevronDown, LogOut, Settings2, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function initialsFor(email: string) {
  const name = email.split("@")[0] ?? email;
  return name.slice(0, 2).toUpperCase();
}

export default function ProfileMenu() {
  const { user, signOut } = useAuth();
  const { displayName } = useProfile();
  const [, navigate] = useLocation();
  const email = user?.email ?? "";
  const label = displayName || email || "Signed in";
  const isAdmin = user?.app_metadata?.role === "admin";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="profile-button" type="button">
          <span className="avatar">{email ? initialsFor(email) : "?"}</span>
          <span className="profile-copy">
            <strong>{label}</strong>
            <small>{isAdmin ? "Admin" : "Member"}</small>
          </span>
          <ChevronDown size={15} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuItem onClick={() => navigate("/settings")}>
          <Settings2 size={15} /> Settings
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem onClick={() => navigate("/admin")}>
            <ShieldCheck size={15} /> Admin
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut()}>
          <LogOut size={15} /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
