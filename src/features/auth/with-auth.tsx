"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { LoadingIndicator } from "@/components/loading/loading-indicator";

interface WithAuthProps {
  children: React.ReactNode;
}

/**
 * Higher-order component to protect routes that require authentication
 * Usage: <WithAuth><Dashboard /></WithAuth>
 */
export function WithAuth({ children }: WithAuthProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(true);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/login");
    } else {
      setIsLoading(false);
    }
  }, [router]);

  if (isLoading) {
    return <LoadingIndicator layout="screen" />;
  }

  return <>{children}</>;
}
