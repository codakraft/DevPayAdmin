import React from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../../ui/components/button/button";
import "../adminManagement/admin-userprofile.css";
import { formatDate, formatUserRoles } from "../../../helpers";
import { useGetAdminUserByIdQuery } from "../../../store/apiSlice";
import { USER_KEY } from "../../../helpers/auth";
import { useAuth } from "../../../context/AuthContext";
import { AdminUser } from "../../../types/types";

// The logged-in admin's details, saved at login. Used while the profile is
// loading and when the admin can't call the user-details endpoint.
const getStoredUser = (): Partial<AdminUser> | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const MyProfile: React.FC = () => {
  const navigate = useNavigate();
  const { user: authUser, roles } = useAuth();

  const { data, isLoading } = useGetAdminUserByIdQuery(authUser?.uid ?? "", {
    skip: !authUser?.uid,
  });
  const stored = getStoredUser();
  const user: Partial<AdminUser> | null = data?.data ?? stored;

  if (!user && isLoading) {
    return (
      <div className="page-header">
        <h1>My Profile</h1>
        <p className="subtitle">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-header">
        <h1>My Profile</h1>
        <p className="subtitle">
          We couldn't load your profile. Please sign in again.
        </p>
      </div>
    );
  }

  const fullName =
    user.fullName ||
    `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() ||
    authUser?.displayName ||
    "-";
  const email = user.email || authUser?.email || "-";
  // Prefer the roles on the fetched profile; fall back to the JWT's roles
  const roleNames =
    formatUserRoles(user) ||
    formatUserRoles({ roles: roles.map((name) => ({ name })) });
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const location = [user.address, user.city, user.state]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <div className="page-header">
        <h1>My Profile</h1>
        <p className="subtitle">Your administrator account details</p>
      </div>

      <div className="admin-profile-container">
        <div className="profile-card">
          <div className="profile-avatar">
            <div className="avatar-circle">
              <span className="avatar-initials">{initials || "A"}</span>
            </div>
          </div>

          <div className="profile-details">
            <div className="detail-row">
              <span className="detail-label">Name</span>
              <span className="detail-value">{fullName}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Email</span>
              <span className="detail-value">{email}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Phone Number</span>
              <span className="detail-value">{user.phoneNumber || "-"}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Address</span>
              <span className="detail-value">{location || "-"}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Gender</span>
              <span className="detail-value">{user.gender || "-"}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Date of Birth</span>
              <span className="detail-value">
                {formatDate(user.dateOfBirth)}
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Role</span>
              <span className="detail-value">
                {roleNames || <span className="status-inactive">No role</span>}
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Status</span>
              <span className="detail-value">
                <span
                  className={
                    user.isActive === false ? "status-inactive" : "status-active"
                  }
                >
                  {user.isActive === false ? "Deactivated" : "Active"}
                </span>
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Date Created</span>
              <span className="detail-value">{formatDate(user.createdAt)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Last Login</span>
              <span className="detail-value">
                {formatDate(user.lastLoginAt)}
              </span>
            </div>
          </div>

          <div className="profile-actions">
            <Button
              variant="outline"
              size="md"
              onClick={() => navigate("/change-password")}
            >
              Change Password
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

export default MyProfile;
