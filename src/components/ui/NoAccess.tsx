import { Lock } from "lucide-react";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

export function NoAccess({ body }: { body: string }) {
  return (
    <div className="card">
      <EmptyState
        icon={Lock}
        title="You don't have access to this"
        body={body}
        action={
          <Button as="link" to="/dashboard" variant="secondary">
            Back to dashboard
          </Button>
        }
      />
    </div>
  );
}
