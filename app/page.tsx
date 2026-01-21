'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';

export default function WelcomePage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/register');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg animate-pulse">Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100 p-4">
      <Card className="w-full max-w-md text-center shadow-2xl border-slate-200 bg-white text-slate-900 dark:bg-card dark:text-card-foreground">
        <CardHeader>
          <CardTitle className="text-3xl font-bold text-slate-900">
            Hello {user.first_name}!
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-600">
            Welcome to your back-office user management system.
          </p>
          <div className="mt-6 p-4 bg-blue-50 rounded-lg text-left">
            <p className="text-sm font-semibold text-blue-900">Session Info:</p>
            <p className="text-xs text-blue-700 break-all mt-1">
              <strong>Token:</strong> {user.token}
            </p>
            <p className="text-xs text-blue-700 mt-1">
              <strong>Email:</strong> {user.email}
            </p>
          </div>
        </CardContent>
        <CardFooter className="flex justify-center">
          <Button className="bg-red-500 text-white hover:bg-red-600" variant="destructive" onClick={logout}>
            Log Out
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
