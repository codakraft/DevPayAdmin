import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./styless.css";
import Button from "../../../ui/components/button/button";
import { Permissions, getErrorMessage } from "../../../helpers/auth";
import { formatPermission, formatRoleName } from "../../../helpers";
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useGetCompaniesQuery,
  useGetPermissionCatalogQuery,
  useUpdateRoleMutation,
} from "../../../store/apiSlice";
import { useAuth } from "../../../context/AuthContext";
import { PermissionCatalogGroup, RoleOption } from "../../../types/types";
import useRoleOptions from "./useRoleOptions";

// Used until the catalog endpoint is available (older backend)
const FALLBACK_CATALOG: PermissionCatalogGroup[] = [
  {
    group: "Permissions",
    permissions: Object.values(Permissions).map((name) => ({
      name,
      label: formatPermission(name),
    })),
  },
];

type EditorTarget = "new" | RoleOption;

function RolesPermissions() {
  const navigate = useNavigate();
  const { allRoles, isLoading, isError } = useRoleOptions();
  const { can, isSuperAdmin, permissions: myPermissions } = useAuth();
  const canManageRoles = can(Permissions.RolesManage);

  const { data: catalogData } = useGetPermissionCatalogQuery();
  const catalog: PermissionCatalogGroup[] = catalogData?.data?.length
    ? catalogData.data
    : FALLBACK_CATALOG;

  // SuperAdmins create roles on a company's behalf, so they pick the company
  const { data: companiesData } = useGetCompaniesQuery(
    { page: 1, pageSize: 100 },
    { skip: !isSuperAdmin || !canManageRoles }
  );
  const companies: { id: string; name: string }[] =
    companiesData?.data?.companies ?? [];

  const [createRole, { isLoading: creating }] = useCreateRoleMutation();
  const [updateRole, { isLoading: updating }] = useUpdateRoleMutation();
  const [deleteRole, { isLoading: deleting }] = useDeleteRoleMutation();
  const saving = creating || updating;

  // Editor state
  const [editing, setEditing] = useState<EditorTarget | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [companyId, setCompanyId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  // Delete blocked by a 409: users hold the role and must be moved first
  const [reassign, setReassign] = useState<{
    role: RoleOption;
    toRoleId: string;
  } | null>(null);

  const labelFor = useMemo(() => {
    const labels = new Map<string, string>();
    catalog.forEach((group) =>
      group.permissions.forEach((p) => labels.set(p.name, p.label))
    );
    return (permission: string) =>
      labels.get(permission) ?? formatPermission(permission);
  }, [catalog]);

  const allPermissionNames = useMemo(
    () => catalog.flatMap((group) => group.permissions.map((p) => p.name)),
    [catalog]
  );

  // Delegation ceiling: nobody can grant a permission they don't hold
  const canGrant = (permission: string) =>
    isSuperAdmin || myPermissions.includes(permission);

  const openCreate = () => {
    setName("");
    setDescription("");
    setSelected(new Set());
    setCompanyId("");
    setFormError(null);
    setEditing("new");
  };

  const openEdit = (role: RoleOption) => {
    setName(role.name);
    setDescription(role.description ?? "");
    setSelected(new Set(role.permissions ?? []));
    setFormError(null);
    setEditing(role);
  };

  const closeEditor = () => {
    setEditing(null);
    setFormError(null);
  };

  const togglePermission = (permission: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return next;
    });
  };

  // Prefills the checkboxes from another role's permission set
  const cloneFrom = (roleId: string) => {
    const source = allRoles.find((r) => r.id === roleId);
    if (source) setSelected(new Set(source.permissions ?? []));
  };

  const handleSave = async () => {
    setFormError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("The role needs a name.");
      return;
    }
    if (selected.size === 0) {
      setFormError("Select at least one permission.");
      return;
    }
    if (editing === "new" && isSuperAdmin && !companyId) {
      setFormError("Select the company this role belongs to.");
      return;
    }

    const permissions = Array.from(selected);
    try {
      if (editing === "new") {
        await createRole({
          name: trimmedName,
          description: description.trim() || undefined,
          permissions,
          companyId: isSuperAdmin ? companyId : undefined,
        }).unwrap();
      } else if (editing) {
        // Preview first: the dry run reports how many users the edit affects
        const preview = await updateRole({
          roleId: editing.id,
          name: trimmedName,
          description: description.trim() || undefined,
          permissions,
          dryRun: true,
        }).unwrap();
        const impact = preview?.data;
        if (impact && !impact.applied) {
          const lines = [
            `This change affects ${impact.affectedUserCount} user(s).`,
          ];
          if (impact.permissionsAdded?.length) {
            lines.push(`Adds: ${impact.permissionsAdded.map(labelFor).join(", ")}`);
          }
          if (impact.permissionsRemoved?.length) {
            lines.push(
              `Removes: ${impact.permissionsRemoved.map(labelFor).join(", ")}`
            );
          }
          lines.push("", "Apply this change?");
          if (!window.confirm(lines.join("\n"))) return;
          await updateRole({
            roleId: editing.id,
            name: trimmedName,
            description: description.trim() || undefined,
            permissions,
          }).unwrap();
        }
      }
      closeEditor();
    } catch (error) {
      setFormError(getErrorMessage(error, "Failed to save the role."));
    }
  };

  const handleDelete = async (role: RoleOption, reassignToRoleId?: string) => {
    if (
      !reassignToRoleId &&
      !window.confirm(`Delete the role "${formatRoleName(role.name)}"?`)
    ) {
      return;
    }
    try {
      await deleteRole({ roleId: role.id, reassignToRoleId }).unwrap();
      setReassign(null);
    } catch (error: any) {
      if (error?.status === 409 && !reassignToRoleId) {
        // Users still hold the role: they must be moved to another one
        setReassign({ role, toRoleId: "" });
      } else {
        alert(getErrorMessage(error, "Failed to delete the role."));
      }
    }
  };

  const renderPermissionChips = (permissions: string[]) => {
    if (
      allPermissionNames.length > 0 &&
      allPermissionNames.every((p) => permissions.includes(p))
    ) {
      return <span className="permission-chip all">All permissions</span>;
    }
    if (permissions.length === 0) {
      return <span className="permission-chip">No permissions</span>;
    }
    return permissions.map((permission) => (
      <span className="permission-chip" key={permission}>
        {labelFor(permission)}
      </span>
    ));
  };

  const renderEditor = () => (
    <div className="form-container">
      <div className="role-form">
        <h2 className="section-heading">
          {editing === "new"
            ? "Create custom role"
            : `Edit ${formatRoleName((editing as RoleOption).name)}`}
        </h2>

        <div className="form-group">
          <label htmlFor="role-name">
            Name<span className="required-field">*</span>
          </label>
          <input
            id="role-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="e.g. Branch Manager"
            disabled={saving}
          />
        </div>

        <div className="form-group">
          <label htmlFor="role-description">Description</label>
          <input
            id="role-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={250}
            placeholder="What this role is for (optional)"
            disabled={saving}
          />
        </div>

        {editing === "new" && isSuperAdmin && (
          <div className="form-group">
            <label htmlFor="role-company">
              Company<span className="required-field">*</span>
            </label>
            <select
              id="role-company"
              className="role-form-select"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              disabled={saving}
            >
              <option value="">Select a company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
            <p className="field-hint">
              Custom roles belong to one company. SuperAdmin roles can't be
              created here.
            </p>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="role-clone">Start from an existing role</label>
          <select
            id="role-clone"
            className="role-form-select"
            defaultValue=""
            onChange={(e) => e.target.value && cloneFrom(e.target.value)}
            disabled={saving}
          >
            <option value="">Don't copy — pick permissions below</option>
            {allRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {formatRoleName(role.name)}
              </option>
            ))}
          </select>
        </div>

        <div className="permissions-section">
          <h3 className="section-heading">Permissions</h3>
          <p className="field-hint">
            You can only grant permissions you hold yourself.
          </p>
          {catalog.map((group) => (
            <div key={group.group}>
              <h4 className="permission-group-title">{group.group}</h4>
              <div className="permission-list">
                {group.permissions.map((permission) => {
                  const grantable = canGrant(permission.name);
                  const checked = selected.has(permission.name);
                  return (
                    <div className="permission-item" key={permission.name}>
                      <div className="checkbox-container">
                        <input
                          type="checkbox"
                          id={`perm-${permission.name}`}
                          checked={checked}
                          // An already-granted permission above the ceiling
                          // stays, but can't be toggled
                          disabled={saving || (!grantable && !checked)}
                          onChange={() => togglePermission(permission.name)}
                        />
                        <label htmlFor={`perm-${permission.name}`}>
                          {permission.label}
                          {permission.description && (
                            <span className="permission-description">
                              {" — "}
                              {permission.description}
                            </span>
                          )}
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {formError && <div className="error-message">{formError}</div>}

        <div className="role-editor-actions">
          <Button variant="outline" size="md" onClick={closeEditor} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={handleSave} disabled={saving}>
            {saving
              ? "Saving..."
              : editing === "new"
              ? "Create role"
              : "Save changes"}
          </Button>
        </div>
      </div>
    </div>
  );

  const renderReassignPanel = () => {
    if (!reassign) return null;
    const otherRoles = allRoles.filter((r) => r.id !== reassign.role.id);
    return (
      <div className="role-reassign-panel">
        <p>
          <strong>{formatRoleName(reassign.role.name)}</strong> still has{" "}
          {reassign.role.userCount ?? "some"} user(s). Choose the role to move
          them to, then delete:
        </p>
        <div className="role-reassign-controls">
          <select
            className="role-form-select"
            value={reassign.toRoleId}
            onChange={(e) =>
              setReassign({ ...reassign, toRoleId: e.target.value })
            }
            disabled={deleting}
          >
            <option value="">Select a role</option>
            {otherRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {formatRoleName(role.name)}
              </option>
            ))}
          </select>
          <Button
            variant="danger"
            size="md"
            disabled={deleting || !reassign.toRoleId}
            onClick={() => handleDelete(reassign.role, reassign.toRoleId)}
          >
            {deleting ? "Deleting..." : "Move users & delete"}
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={() => setReassign(null)}
            disabled={deleting}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  };

  const renderRoles = () => {
    if (isLoading) return <p className="page-subtitle">Loading roles...</p>;
    if (isError) {
      return <div className="error-message">Failed to load roles.</div>;
    }
    return (
      <div className="roles-matrix">
        {allRoles.map((role) => (
          <div className="roles-matrix-row" key={role.id}>
            <div className="roles-matrix-role">
              {formatRoleName(role.name)}
              <div className="role-meta">
                <span
                  className={`role-badge ${role.isSystem ? "system" : "custom"}`}
                >
                  {role.isSystem ? "System" : "Custom"}
                </span>
                {typeof role.userCount === "number" && (
                  <span className="role-user-count">
                    {role.userCount} user{role.userCount === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              {role.description && (
                <p className="role-description">{role.description}</p>
              )}
              {canManageRoles && role.isSystem === false && (
                <div className="role-row-actions">
                  <button
                    type="button"
                    className="role-action-link"
                    onClick={() => openEdit(role)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="role-action-link danger"
                    onClick={() => handleDelete(role)}
                    disabled={deleting}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
            <div className="roles-matrix-permissions">
              {renderPermissionChips(role.permissions ?? [])}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="role-management-page">
      <div className="page-header">
        <button
          type="button"
          className="back-link"
          onClick={() => navigate("/admin-management")}
        >
          ← Back to Admin Management
        </button>
        <h1>Roles & Permissions</h1>
        <p className="page-subtitle">
          {canManageRoles
            ? "System roles are platform-defined and can't be edited. Custom roles can be created from the permission catalog and assigned from the Admin Management table."
            : "What each role can do. Assign a role to an admin from the Admin Management table."}
        </p>
        {canManageRoles && !editing && (
          <Button variant="primary" size="md" onClick={openCreate}>
            Create custom role
          </Button>
        )}
      </div>

      {renderReassignPanel()}
      {editing ? renderEditor() : renderRoles()}
    </div>
  );
}

export default RolesPermissions;
