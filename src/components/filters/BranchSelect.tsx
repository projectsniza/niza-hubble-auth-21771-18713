import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Org { id: string; name: string }
interface Branch { id: string; name: string; organization_id: string }

interface BranchSelectProps {
  organizations: Org[];
  branches: Branch[];
  value: string;
  /** Called with the branch id ('' for all) and that branch's organisation id ('' for all). */
  onChange: (branchId: string, organizationId: string) => void;
  className?: string;
}

// "By Branch" picker: goes straight to the branches (under their organisation's name when there
// are several organisations) instead of asking for an organisation first.
export function BranchSelect({ organizations, branches, value, onChange, className = 'w-56' }: BranchSelectProps) {
  const sorted = [...branches].sort((a, b) => a.name.localeCompare(b.name));
  const groups = organizations.length > 1
    ? organizations
        .map(org => ({ org, items: sorted.filter(b => b.organization_id === org.id) }))
        .filter(g => g.items.length > 0)
    : [];
  const ungrouped = organizations.length > 1
    ? sorted.filter(b => !organizations.some(o => o.id === b.organization_id))
    : sorted;

  return (
    <Select
      value={value || 'all'}
      onValueChange={(v) => {
        if (v === 'all') return onChange('', '');
        onChange(v, branches.find(b => b.id === v)?.organization_id || '');
      }}
    >
      <SelectTrigger className={className}>
        <SelectValue placeholder="Select Branch" />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        <SelectItem value="all">All Branches</SelectItem>
        {groups.map(({ org, items }) => (
          <SelectGroup key={org.id}>
            <SelectLabel className="text-xs text-muted-foreground">{org.name}</SelectLabel>
            {items.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectGroup>
        ))}
        {ungrouped.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
