'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ThemeToggle } from '@/components/theme-toggle';

type ReqresUser = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  avatar: string;
};

const PER_PAGE = 6;

const userSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  job: z.string().optional(),
});

type UserFormValues = z.infer<typeof userSchema>;

export default function DashboardPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<ReqresUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ReqresUser | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/register');
    }
  }, [user, loading, router]);

  useEffect(() => {
    let cancelled = false;

    async function loadAllUsers() {
      if (loading || !user) return;

      setUsersLoading(true);
      setUsersError(null);

      try {
        const first = await apiFetch(`/users?page=1&per_page=${PER_PAGE}`);
        const totalPages: number = first.total_pages ?? 1;

        const pagePromises =
          totalPages > 1
            ? Array.from({ length: totalPages - 1 }, (_, i) =>
                apiFetch(`/users?page=${i + 2}&per_page=${PER_PAGE}`)
              )
            : [];

        const rest = (await Promise.all(pagePromises)) as Array<{ data?: ReqresUser[] }>;
        const all: ReqresUser[] = [
          ...(first.data ?? []),
          ...rest.flatMap((r) => r.data ?? []),
        ];

        if (!cancelled) {
          setUsers(all);
          setPage(1);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to load users';
        if (!cancelled) setUsersError(message);
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    }

    loadAllUsers();
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(users.length / PER_PAGE)), [users.length]);
  const pagedUsers = useMemo(() => {
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * PER_PAGE;
    return users.slice(start, start + PER_PAGE);
  }, [page, totalPages, users]);

  useEffect(() => {
    // If deletions shrink total pages, keep page in range.
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const createForm = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: { first_name: '', last_name: '', email: '', job: '' },
  });

  const editForm = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: { first_name: '', last_name: '', email: '', job: '' },
  });

  useEffect(() => {
    if (editingUser) {
      editForm.reset({
        first_name: editingUser.first_name,
        last_name: editingUser.last_name,
        email: editingUser.email,
        job: '',
      });
    }
  }, [editingUser, editForm]);

  async function handleCreate(values: UserFormValues) {
    setSaving(true);
    setUsersError(null);
    try {
      const name = `${values.first_name} ${values.last_name}`.trim();
      const response = await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({ name, job: values.job ?? 'staff', email: values.email }),
      });

      const nextId = Math.max(0, ...users.map((u) => u.id)) + 1;
      const created: ReqresUser = {
        id: typeof response?.id === 'number' ? response.id : nextId,
        first_name: values.first_name,
        last_name: values.last_name,
        email: values.email,
        avatar: `https://i.pravatar.cc/150?u=${encodeURIComponent(values.email)}`,
      };

      // Simulate backend mutation in local state (refresh discards it).
      setUsers((prev) => [created, ...prev]);
      setPage(1);
      setCreateOpen(false);
      createForm.reset({ first_name: '', last_name: '', email: '', job: '' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create user';
      setUsersError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(id: number, values: UserFormValues) {
    setSaving(true);
    setUsersError(null);
    try {
      await apiFetch(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          first_name: values.first_name,
          last_name: values.last_name,
          email: values.email,
          job: values.job ?? 'staff',
        }),
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? { ...u, first_name: values.first_name, last_name: values.last_name, email: values.email }
            : u
        )
      );
      setEditingUser(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update user';
      setUsersError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = window.confirm('Delete this user? This is simulated locally and will reset on refresh.');
    if (!ok) return;

    setUsersError(null);
    // Optimistic UI: remove immediately from local state.
    setUsers((prev) => prev.filter((u) => u.id !== id));
    try {
      await apiFetch(`/users/${id}`, { method: 'DELETE' });
    } catch (err: unknown) {
      // Keep it removed in UI even if the request fails (local-state simulation).
      const message = err instanceof Error ? err.message : 'Failed to delete user';
      setUsersError(message);
    }
  }

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg animate-pulse">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        <Card className="shadow-2xl border-slate-200 bg-white text-slate-900 dark:bg-card dark:text-card-foreground">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="text-2xl">User Management Dashboard</CardTitle>
              <p className="text-sm text-slate-600 dark:text-muted-foreground">
                Signed in as <span className="font-medium">{user.email}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button>Create user</Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Create new user</DialogTitle>
                  </DialogHeader>

                  <form
                    className="space-y-4"
                    onSubmit={createForm.handleSubmit(handleCreate)}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="create-first">First name</Label>
                        <Input id="create-first" {...createForm.register('first_name')} />
                        {createForm.formState.errors.first_name && (
                          <p className="text-xs text-destructive">
                            {createForm.formState.errors.first_name.message}
                          </p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="create-last">Last name</Label>
                        <Input id="create-last" {...createForm.register('last_name')} />
                        {createForm.formState.errors.last_name && (
                          <p className="text-xs text-destructive">
                            {createForm.formState.errors.last_name.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="create-email">Email</Label>
                      <Input id="create-email" type="email" {...createForm.register('email')} />
                      {createForm.formState.errors.email && (
                        <p className="text-xs text-destructive">
                          {createForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="create-job">Job (optional)</Label>
                      <Input id="create-job" placeholder="staff" {...createForm.register('job')} />
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreateOpen(false)}
                        disabled={saving}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={saving}>
                        {saving ? 'Creating...' : 'Create'}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>

              <Button variant="outline" onClick={logout}>
                Log out
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Separator />

            {usersError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {usersError}
              </div>
            )}

            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[64px]">Avatar</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usersLoading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-slate-600">
                        Loading users...
                      </TableCell>
                    </TableRow>
                  ) : pagedUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-slate-600">
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedUsers.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={u.avatar} alt={`${u.first_name} ${u.last_name}`} />
                            <AvatarFallback>
                              {u.first_name?.[0]}
                              {u.last_name?.[0]}
                            </AvatarFallback>
                          </Avatar>
                        </TableCell>
                        <TableCell className="font-medium">
                          {u.first_name} {u.last_name}
                        </TableCell>
                        <TableCell className="text-slate-700">{u.email}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              onClick={() => setEditingUser(u)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="destructive"
                              onClick={() => void handleDelete(u.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-slate-600">
                Page <span className="font-medium">{page}</span> of{' '}
                <span className="font-medium">{totalPages}</span>
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit user</DialogTitle>
            </DialogHeader>

            <form
              className="space-y-4"
              onSubmit={editForm.handleSubmit((values) => {
                if (!editingUser) return;
                void handleUpdate(editingUser.id, values);
              })}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="edit-first">First name</Label>
                  <Input id="edit-first" {...editForm.register('first_name')} />
                  {editForm.formState.errors.first_name && (
                    <p className="text-xs text-destructive">
                      {editForm.formState.errors.first_name.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="edit-last">Last name</Label>
                  <Input id="edit-last" {...editForm.register('last_name')} />
                  {editForm.formState.errors.last_name && (
                    <p className="text-xs text-destructive">
                      {editForm.formState.errors.last_name.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="edit-email">Email</Label>
                <Input id="edit-email" type="email" {...editForm.register('email')} />
                {editForm.formState.errors.email && (
                  <p className="text-xs text-destructive">
                    {editForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="edit-job">Job (optional)</Label>
                <Input id="edit-job" placeholder="staff" {...editForm.register('job')} />
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
