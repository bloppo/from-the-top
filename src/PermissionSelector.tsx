import { permissionGroups, permissionLimit, requiredAdminPermissions, standardPermissions } from './permissions'

type PermissionSelectorProps = {
  role: string | null
  original: string[]
  selected: string[]
  onChange: (permissions: string[]) => void
  actorRole: string | null
  grants: string[]
  disabled?: boolean
}

export default function PermissionSelector({
  role, original, selected, onChange, actorRole, grants, disabled,
}: PermissionSelectorProps) {
  const custom = original.filter((key) => !standardPermissions.includes(key))
  const groups = [...permissionGroups]
  if (custom.length) {
    groups.push({
      title: 'Existing custom permissions',
      requiredForAdmin: false,
      options: custom.map((key) => [key, key]),
    })
  }

  const required = role === 'admin' ? requiredAdminPermissions : []
  const limit = permissionLimit(role)
  const editable = [...standardPermissions, ...custom].filter((key) =>
    (!key.startsWith('sessions:') || role === 'admin') &&
    (!limit || limit.includes(key)) &&
    !required.includes(key) && (actorRole === 'admin' || (role !== 'admin' && grants.includes(key))),
  )
  const editableCount = editable.filter((key) => selected.includes(key)).length

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <legend className="sr-only">Permissions</legend>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold" aria-live="polite">Permissions ({selected.length})</span>
        <div className="flex gap-4 text-blue-800">
          <button
            type="button"
            disabled={editableCount === editable.length}
            onClick={() => onChange([...new Set([...selected, ...editable])])}
            className="hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            Select all
          </button>
          <button
            type="button"
            disabled={editableCount === 0}
            onClick={() => onChange(selected.filter((key) => !editable.includes(key)))}
            className="hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            Clear all
          </button>
        </div>
      </div>
      {limit && (
        <p className="text-xs text-slate-600">
          {role === 'manager'
            ? 'Managers can manage standard user accounts only. They cannot assign roles.'
            : 'Auditors have read-only access.'}
        </p>
      )}
      {actorRole !== 'admin' && (
        <p className="text-xs text-slate-600">You can grant only permissions you have.</p>
      )}
      {groups.map(({ title, options, requiredForAdmin }) => (
        <fieldset key={title} className="min-w-0 border-t border-slate-200">
          <legend className="pr-2 text-sm font-medium">
            {title}
            {title === 'Sessions' && role !== 'admin' && (
              <span className="ml-2 text-xs font-normal text-slate-500">Admin only</span>
            )}
            {role === 'admin' && requiredForAdmin && (
              <span className="ml-2 text-xs font-normal text-slate-500">Required for admin</span>
            )}
          </legend>
          <div className="mt-2 grid gap-x-3 gap-y-2 sm:grid-cols-2">
            {options.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-blue-800"
                  disabled={!editable.includes(key)}
                  checked={selected.includes(key)}
                  onChange={(event) => onChange(event.target.checked
                    ? [...selected, key]
                    : selected.filter((item) => item !== key))}
                />
                <span className="break-all">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </fieldset>
  )
}
