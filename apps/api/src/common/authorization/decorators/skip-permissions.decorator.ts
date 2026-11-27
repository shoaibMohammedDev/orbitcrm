import { SetMetadata } from "@nestjs/common";

export const SKIP_WORKSPACE_PERMISSIONS_KEY = "skip_workspace_permissions";

export const SkipPermissions = () => SetMetadata(SKIP_WORKSPACE_PERMISSIONS_KEY, true);
