import { useEffect, useState } from "react";
import { Bell, Check, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  acceptInvite,
  declineInvite,
  listMyInvites,
  listOtherUsers,
  type HouseholdInvite,
  type OtherUser,
} from "@/lib/data/household";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function InvitesBell() {
  const { user } = useAuth();
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);
  const [others, setOthers] = useState<OtherUser[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    Promise.all([listMyInvites(), listOtherUsers()])
      .then(([allInvites, otherUsers]) => {
        setInvites(allInvites.filter((invite) => invite.invitee_id === user.id && invite.status === "pending"));
        setOthers(otherUsers);
      })
      .catch(() => {});
  };

  useEffect(load, [user]);

  const emailFor = (id: string) => others.find((other) => other.id === id)?.email ?? "Someone";

  const respond = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) await acceptInvite(id);
      else await declineInvite(id);
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="invites-bell" type="button">
          <span className="icon-wrap">
            <Bell size={15} />
            {invites.length > 0 && <span />}
          </span>
          <span className="profile-copy">
            <strong>{invites.length > 0 ? `${invites.length} pending invite${invites.length > 1 ? "s" : ""}` : "Invites"}</strong>
            <small>{invites.length > 0 ? "Tap to review" : "You're all caught up"}</small>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-72">
        {invites.length === 0 && <p className="auth-notice">No pending invites.</p>}
        {invites.map((invite) => (
          <div key={invite.id} className="connections-row">
            <div>
              <strong>{emailFor(invite.inviter_id)}</strong>
              <p className="connections-meta">wants to share their household with you</p>
            </div>
            <div className="invite-actions">
              <button
                type="button"
                className="icon-button subtle"
                aria-label="Accept invite"
                disabled={busyId === invite.id}
                onClick={() => respond(invite.id, true)}
              >
                <Check size={15} />
              </button>
              <button
                type="button"
                className="icon-button subtle"
                aria-label="Decline invite"
                disabled={busyId === invite.id}
                onClick={() => respond(invite.id, false)}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
