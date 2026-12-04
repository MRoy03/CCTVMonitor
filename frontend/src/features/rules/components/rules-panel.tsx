"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useCreateRule, useDeleteRule, useRules, useSetRuleEnabled } from "../hooks";
import { CONDITION_VOCABULARY } from "../vocabulary";
import { RuleBuilder } from "./rule-builder";

export function RulesPanel({ cameraId }: { cameraId: string }) {
  const { data: rules, isLoading } = useRules(cameraId);
  const setEnabled = useSetRuleEnabled();
  const deleteRule = useDeleteRule();
  const createRule = useCreateRule();
  const [creating, setCreating] = useState(false);

  if (creating) {
    return (
      <div className="space-y-4">
        <RuleBuilder
          initialCameraId={cameraId}
          submitting={createRule.isPending}
          onSubmit={(values) =>
            createRule.mutate(values, {
              onSuccess: () => {
                toast.success("Rule created");
                setCreating(false);
              },
              onError: (error) =>
                toast.error(error instanceof Error ? error.message : "Could not create rule"),
            })
          }
        />
        <Button variant="outline" onClick={() => setCreating(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" /> New rule
        </Button>
      </div>

      {!isLoading && rules?.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No rules yet for this source. Draw a zone, then create a rule for it.
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {rules?.map((rule) => {
          const vocab = CONDITION_VOCABULARY[rule.conditions.type];
          return (
            <Card key={rule.id}>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <span className="font-medium">{rule.name}</span>
                  <p className="text-sm text-muted-foreground">{vocab?.label}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={(checked) =>
                      setEnabled.mutate({ ruleId: rule.id, enabled: checked })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      deleteRule.mutate(rule.id, {
                        onSuccess: () => toast.success("Rule deleted"),
                      })
                    }
                  >
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
