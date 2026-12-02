import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type {
  ContactDto,
  CreateContactInput,
  PaginatedResponse,
  UpdateContactInput,
} from "@orbitcrm/contracts";
import {
  contactListQuerySchema,
  createContactSchema,
  updateContactSchema,
} from "@orbitcrm/validation";

import type { AuthenticatedSession } from "../../common/auth/authenticated-session";
import { CurrentSession } from "../../common/auth/current-session.decorator";
import { SessionAuthGuard } from "../../common/auth/session-auth.guard";
import { RequirePermissions } from "../../common/authorization/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import {
  CurrentWorkspace,
  type ActiveWorkspaceContext,
} from "../../common/tenancy/workspace-context";
import { parseUuidParam } from "../../common/validation/parse";
import { ContactsService } from "./contacts.service";

@Controller("contacts")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ContactsController {
  constructor(@Inject(ContactsService) private readonly contacts: ContactsService) {}

  @Get()
  @RequirePermissions("contacts:read")
  list(
    @Query() query: unknown,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<PaginatedResponse<ContactDto>> {
    const parsed = contactListQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException("Invalid contact query");
    }
    return this.contacts.list(ctx.workspace.id, parsed.data);
  }

  @Get(":id")
  @RequirePermissions("contacts:read")
  get(
    @Param("id") id: string,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
  ): Promise<ContactDto> {
    return this.contacts.get(ctx.workspace.id, parseUuidParam(id, "contact id"));
  }

  @Post()
  @RequirePermissions("contacts:create")
  async create(
    @Body() body: CreateContactInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ContactDto> {
    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid contact data");
    }
    return this.contacts.create(ctx.workspace.id, session.user.id, parsed.data);
  }

  @Patch(":id")
  @RequirePermissions("contacts:update")
  async update(
    @Param("id") id: string,
    @Body() body: UpdateContactInput,
    @CurrentWorkspace() ctx: ActiveWorkspaceContext,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ContactDto> {
    const parsed = updateContactSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid contact data");
    }
    return this.contacts.update(
      ctx.workspace.id,
      parseUuidParam(id, "contact id"),
      session.user.id,
      parsed.data,
    );
  }
}
