import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Notice } from "../../components/ui/notice";
import { AuthError } from "@/lib/auth-errors";

interface AuthErrorAlertProps {
  error: AuthError;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function AuthErrorAlert({ error, onRetry, isRetrying }: AuthErrorAlertProps) {
  const shouldShowRetry =
    onRetry && error.retryable && !error.userMessage.includes("already registered");

  return (
    <Notice tone="error" icon={<AlertCircle className="h-5 w-5" />} title={error.userMessage}>
      {shouldShowRetry && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          className="h-8 text-xs"
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          {isRetrying ? "Retrying..." : "Try again"}
        </Button>
      )}
    </Notice>
  );
}
