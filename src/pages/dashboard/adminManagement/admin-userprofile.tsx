import React, { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Button from "../../../ui/components/button/button";
import "./admin-userprofile.css";
import "./styless.css";
import {
  formatDate,
  formatPermission,
  formatRoleName,
  formatUserRoles,
} from "../../../helpers";
import {
  useGetAdminUserByIdQuery,
  useGetUserAccessQuery,
  useUpdateAdminUserMutation,
} from "../../../store/apiSlice";
import { getErrorMessage } from "../../../helpers/auth";
import { AdminUser } from "../../../types/types";
import useAdminUserActions from "./useAdminUserActions";

const AdminUserProfile: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { userId } = useParams();
  const stateUser: AdminUser | undefined = location.state?.user;

  // Loaded by id so a refresh or shared link works, and refetched after any
  // change. Falls back to the user passed from the table while loading.
  const { data, isLoading } = useGetAdminUserByIdQuery(userId ?? "", {
    skip: !userId,
  });
  const user = data?.data ?? stateUser;
  const [updateAdminUser, { isLoading: savingName }] =
    useUpdateAdminUserMutation();

  // Why this user can (or can't) do something: each role's permissions and
  // the effective union. Hidden when the endpoint isn't available.
  const accessUserId = userId ?? stateUser?.id ?? "";
  const { data: accessData, isError: accessError } = useGetUserAccessQuery(
    accessUserId,
    { skip: !accessUserId }
  );
  const access = accessError ? undefined : accessData?.data;

  const { assignableRoles, busyUserId, canManageUser, changeRole, setActive } =
    useAdminUserActions();

  const [isEditing, setIsEditing] = useState(false);
  const [roleId, setRoleId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  const backLink = (
    <button
      type="button"
      className="back-link"
      onClick={() => navigate("/admin-management")}
    >
      ← Back to Admin Management
    </button>
  );

  if (!user && isLoading) {
    return (
      <div className="page-header">
        {backLink}
        <h1>Admin User Profile</h1>
        <p className="subtitle">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-header">
        {backLink}
        <h1>Admin User Profile</h1>
        <p className="subtitle">
          Admin not found. Go back to the{" "}
          <Link to="/admin-management">Admin Management</Link> table.
        </p>
      </div>
    );
  }

  const isBusy = busyUserId === user.id || savingName;
  const canEdit = canManageUser(user);
  const currentRoleIds = (user.roles ?? []).map((r) => r.id);
  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const startEditing = () => {
    // Preselect the current role when the user has exactly one we can assign
    const current = assignableRoles.filter(
      (r) => currentRoleIds.includes(r.id) || r.name === user.role
    );
    setRoleId(current.length === 1 ? current[0].id : "");
    setIsActive(user.isActive);
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setIsEditing(true);
  };

  const roleChanged =
    !!roleId &&
    !(
      currentRoleIds.length <= 1 &&
      (currentRoleIds.includes(roleId) ||
        assignableRoles.find((r) => r.id === roleId)?.name === user.role)
    );
  const statusChanged = isActive !== user.isActive;
  const nameChanged =
    firstName.trim() !== user.firstName || lastName.trim() !== user.lastName;
  const nameValid =
    firstName.trim().length > 0 &&
    firstName.trim().length <= 100 &&
    lastName.trim().length > 0 &&
    lastName.trim().length <= 100;

  const handleUpdate = async () => {
    if (nameChanged) {
      try {
        await updateAdminUser({
          userId: user.id,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        }).unwrap();
      } catch (error) {
        alert(getErrorMessage(error, "Failed to update the name"));
        return;
      }
    }
    if (roleChanged && !(await changeRole(user, roleId))) return;
    if (statusChanged && !(await setActive(user, isActive))) return;
    setIsEditing(false);
  };

  const handleToggleActive = () => setActive(user, !user.isActive);

  return (
    <>
      <div className="page-header">
        {backLink}
        <h1>Admin User Profile</h1>
        <p className="subtitle">Manage administrator details and permissions</p>
      </div>

      <div className="admin-profile-container">
        <div className="profile-card">
          <div className="profile-avatar">
            <div className="avatar-circle">
              <span className="avatar-initials">{initials}</span>
            </div>
          </div>

          <div className="profile-details">
            <div className="detail-row">
              <span className="detail-label">Name</span>
              {isEditing ? (
                <div className="name-inputs">
                  <input
                    className="detail-input"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    aria-label="First name"
                    maxLength={100}
                    disabled={isBusy}
                  />
                  <input
                    className="detail-input"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    aria-label="Last name"
                    maxLength={100}
                    disabled={isBusy}
                  />
                </div>
              ) : (
                <span className="detail-value">{user.fullName}</span>
              )}
            </div>

            <div className="detail-row">
              <span className="detail-label">Email</span>
              <span className="detail-value">{user.email}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Role</span>
              {isEditing ? (
                <select
                  className="detail-input"
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  disabled={isBusy}
                >
                  <option value="">
                    {currentRoleIds.length > 1
                      ? `Keep current (${formatUserRoles(user)})`
                      : "Select a role"}
                  </option>
                  {assignableRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {formatRoleName(role.name)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="detail-value">
                  {formatUserRoles(user) || (
                    <span className="status-inactive">No role</span>
                  )}
                </span>
              )}
            </div>

            <div className="detail-row">
              <span className="detail-label">Date Created</span>
              <span className="detail-value">{formatDate(user.createdAt)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Status</span>
              {isEditing ? (
                <select
                  className="detail-input"
                  value={isActive ? "active" : "inactive"}
                  onChange={(e) => setIsActive(e.target.value === "active")}
                  disabled={isBusy}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </select>
              ) : (
                <span className="detail-value">
                  <span
                    className={user.isActive ? "status-active" : "status-inactive"}
                  >
                    {user.isActive ? "Active" : "Deactivated"}
                  </span>
                </span>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="profile-actions">
              {isEditing ? (
                <>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setIsEditing(false)}
                    disabled={isBusy}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleUpdate}
                    disabled={
                      isBusy ||
                      !nameValid ||
                      (!nameChanged && !roleChanged && !statusChanged)
                    }
                  >
                    {isBusy ? "Saving..." : "Update"}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" size="md" onClick={startEditing}>
                    Edit
                  </Button>
                  <Button
                    variant={user.isActive ? "danger" : "primary"}
                    size="md"
                    onClick={handleToggleActive}
                    disabled={isBusy}
                  >
                    {user.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {access && (
          <div className="profile-card access-card">
            <h3 className="access-card-title">Access</h3>
            <p className="access-card-subtitle">
              What each role supplies, and everything this user can do.
            </p>
            {access.roles.map((role) => (
              <div className="access-role" key={role.roleId}>
                <div className="access-role-name">
                  {formatRoleName(role.name)}
                  <span
                    className={`role-badge ${role.isSystem ? "system" : "custom"}`}
                  >
                    {role.isSystem ? "System" : "Custom"}
                  </span>
                </div>
                <div className="access-role-permissions">
                  {role.permissions.length === 0 ? (
                    <span className="permission-chip">No permissions</span>
                  ) : (
                    role.permissions.map((permission) => (
                      <span className="permission-chip" key={permission}>
                        {formatPermission(permission)}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
            <div className="access-role effective">
              <div className="access-role-name">Effective permissions</div>
              <div className="access-role-permissions">
                {access.effectivePermissions.length === 0 ? (
                  <span className="permission-chip">None</span>
                ) : (
                  access.effectivePermissions.map((permission) => (
                    <span className="permission-chip all" key={permission}>
                      {formatPermission(permission)}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default AdminUserProfile;
