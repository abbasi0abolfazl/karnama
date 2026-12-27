# MCP Tool Contracts & Sample Calls — Karnama MCP v0.2.0

## New Tools (All use `z.object(...).strict()`, `openWorldHint: false`, sanitized audit logs)
1. `create_habit` (`habits:write`, `idempotentHint: true`, `destructiveHint: false`)
   - Sample (duration): `{"name":"مطالعه عمیق روزانه","type":"duration","target":120,"unit":"دقیقه","weeklyTarget":7,"idempotencyKey":"habit-deep-study-001"}`
2. `update_habit` (`habits:write`, `idempotentHint: true`, `destructiveHint: true`)
   - Sample (count): `{"habitId":"<habit-id>","name":"نوشیدن آب کافی","target":8,"unit":"لیوان"}`
3. `create_project` (`projects:write`, `idempotentHint: true`, `destructiveHint: false`)
   - Sample: `{"workspaceId":"<ws-id>","name":"StoreMesh","color":"#7CC7F2","idempotencyKey":"proj-storemesh-001"}`
4. `update_project` (`projects:write`, `idempotentHint: true`, `destructiveHint: true`)
   - Sample: `{"projectId":"<project-id>","name":"StoreMesh Platform"}`
5. `create_workspace` (`workspaces:write`, `idempotentHint: true`, `destructiveHint: false`)
   - Sample: `{"name":"توسعه محصول","color":"#B79CFF","idempotencyKey":"ws-product-001"}`
6. `update_workspace` (`workspaces:write`, `idempotentHint: true`, `destructiveHint: true`)
   - Sample: `{"workspaceId":"<ws-id>","name":"محصول و مهندسی"}`

## Normalized Error Categories
`UNAUTHENTICATED`, `INSUFFICIENT_SCOPE`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL_ERROR`
