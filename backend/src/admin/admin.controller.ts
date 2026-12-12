import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuditLogResponseDto } from '../audit/dto/audit-log-response.dto';
import { ApiPaginatedResponse } from '../common/decorators/api-paginated-response.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { PaginatedResponse } from '../common/dto/paginated-response.dto';
import { ProviderType } from '../common/enums/provider-type.enum';
import { Role } from '../common/enums/role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminBookingsService } from './admin-bookings.service';
import { AdminProvidersService } from './admin-providers.service';
import { AdminService } from './admin.service';
import { AdminBookingResponseDto } from './dto/admin-booking-response.dto';
import { ListAdminBookingsQueryDto } from './dto/list-admin-bookings-query.dto';
import { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto';
import { ProviderAnalyticsResponseDto } from './dto/provider-analytics-response.dto';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { ListProvidersQueryDto } from './dto/list-providers-query.dto';
import { ProviderListItemResponseDto } from './dto/provider-list-item-response.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ProviderStatusResponseDto } from './dto/provider-status-response.dto';
import { PROVIDER_TYPE_MESSAGE } from './admin.constants';

/** `:type` of the provider routes (ACC-15): `hotel` or `airline`, else 400. */
export const PROVIDER_TYPE_PIPE = new ParseEnumPipe(ProviderType, {
  exceptionFactory: () => new BadRequestException(PROVIDER_TYPE_MESSAGE),
});

/** The admin console (`/api/admin/*`). Every route is for administrators only. */
@ApiTags('admin')
@ApiCookieAuth()
@ApiUnauthorizedResponse({
  description: 'Not logged in, or the access token is invalid or expired',
})
@Roles(Role.Admin)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminBookingsService: AdminBookingsService,
    private readonly adminAnalyticsService: AdminAnalyticsService,
    private readonly adminProvidersService: AdminProvidersService,
  ) {}

  @Get('accounts')
  @ApiOperation({
    summary: 'List all accounts (ACC-14)',
    description:
      'Admin only. Every account (users, moderators and admins), newest first, 10 per page by default (GEN-05), with name, email, role, status and registration date (`createdAt`). `search` matches part of the name or the email in any letter case; `role` and `status` filter. All given filters must match. An empty result is `items: []`.',
  })
  @ApiPaginatedResponse(UserResponseDto)
  @ApiBadRequestResponse({
    description:
      '`page`, `limit`, `search`, `role` or `status` is invalid, or the query has a parameter that is not allowed',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  listAccounts(
    @Query() query: ListAccountsQueryDto,
  ): Promise<PaginatedResponse<UserResponseDto>> {
    return this.adminService.listAccounts(query);
  }

  @Get('bookings')
  @ApiOperation({
    summary: 'List all bookings (ACC-17)',
    description:
      'Admin only, read only. Every flight booking and hotel reservation, newest first (when it was made), 10 per page by default (GEN-05). Each row: the reference (null until confirmed), the status, the account that booked (`id`, `name`, `email`), the providers (the hotel, or the distinct airlines of the flights), the trip dates (flight: first departure and last arrival in UTC; hotel: check-in and check-out as YYYY-MM-DD), the amount in minor units with its currency, and when it was made. All five statuses are listed, `pending_payment` and `expired` too. `type` (flight or hotel) and `status` filter; `from` and `to` (YYYY-MM-DD, both included, UTC) filter on the day the booking was made, not on the travel dates. All given filters must match. An empty result is `items: []`. No passenger, payment or policy data is returned.',
  })
  @ApiPaginatedResponse(AdminBookingResponseDto)
  @ApiBadRequestResponse({
    description:
      '`page`, `limit`, `type`, `status`, `from` or `to` is invalid, `from` is after `to`, or the query has a parameter that is not allowed',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  listBookings(
    @Query() query: ListAdminBookingsQueryDto,
  ): Promise<PaginatedResponse<AdminBookingResponseDto>> {
    return this.adminBookingsService.list(query);
  }

  @Get('analytics/providers')
  @ApiOperation({
    summary:
      'Bookings and revenue per airline and hotel over a period (BON-01)',
    description:
      'Admin only, read only. The analytics dashboard: for the period `from` to `to` (both required, YYYY-MM-DD, both days included, UTC), how many bookings each airline and hotel had and the money they brought. **Period:** a booking belongs to the period by the day it was made (`createdAt`), as in GET /api/admin/bookings, not by its travel dates. **Counted bookings:** `confirmed`, `completed` and `cancelled` (they were paid); `pending_payment` and `expired` are not counted. `bookings` includes the cancelled ones and `cancelled` says how many. **Money** (whole minor units of the platform currency, PAY-04): `grossRevenue` is the succeeded payments of the counted bookings plus the succeeded fare-difference payments of their flight changes (FLT-27); `refunded` is the completed (`refunded`) refunds of the same bookings and changes, pending and failed refunds are not subtracted; `netRevenue` is `grossRevenue - refunded`. **Providers:** a hotel reservation counts for its hotel. A flight booking counts once for each distinct airline of its flights, and its money (its payment and refund, with those of its flight changes) is split by the share of each airline in `fare x seatsReserved`, in whole minor units, the rounding remainder to the airline of the first flight, so the shares add up to the money of the booking. The flights are the current flights of the booking: after a change, the airline it left has no share. Extra-bag and infant fees are shared in the same proportion, not by the airline that charged them. **Totals** cover the whole period and count each booking once. `type` (`flight` or `hotel`) limits both the providers and the totals to airlines or hotels. **Providers listed:** those with a counted booking in the period, by `netRevenue` (highest first), then `name`, then `providerId`, 10 per page by default (GEN-05); an empty period gives totals of 0 and `items: []`. No user, passenger, payment or Stripe data is returned.',
  })
  @ApiOkResponse({
    description: 'The totals and one page of providers',
    type: ProviderAnalyticsResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      '`from` or `to` is missing or not a real YYYY-MM-DD date, `from` is after `to`, `type`, `page` or `limit` is invalid, or the query has a parameter that is not allowed',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  providerAnalytics(
    @Query() query: ProviderAnalyticsQueryDto,
  ): Promise<ProviderAnalyticsResponseDto> {
    return this.adminAnalyticsService.providers(query);
  }

  @Get('audit-logs')
  @ApiOperation({
    summary: 'List the audit log of admin actions (GEN-07)',
    description:
      'Admin only. Every recorded admin action, newest first, 10 per page by default (GEN-05): who acted (`adminId`), what they did (`action`), on which record (`targetType`, `targetId`), a short note (`details`) and when (`createdAt`, UTC). `action`, `adminId`, `targetType` and `targetId` filter, and all given filters must match. The log is append-only: no route changes or deletes a record. Recorded today: password resets (ACC-07a), moderator creation (ACC-13), account suspension and reactivation (ACC-15, ACC-16), provider deactivation and reactivation (ACC-15), and report handling and content moderation (GEN-10).',
  })
  @ApiPaginatedResponse(AuditLogResponseDto)
  @ApiBadRequestResponse({
    description:
      '`page`, `limit`, `action`, `adminId`, `targetType` or `targetId` is invalid, or the query has a parameter that is not allowed',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  listAuditLogs(
    @Query() query: ListAuditLogsQueryDto,
  ): Promise<PaginatedResponse<AuditLogResponseDto>> {
    return this.adminService.listAuditLogs(query);
  }

  @Post('moderators')
  @ApiOperation({
    summary: 'Create a hotel or airline moderator account (ACC-13)',
    description:
      'Admin only. Creates an active `airline_moderator` or `hotel_moderator` account linked to exactly one airline or hotel (`providerId`), with the temporary password the admin chose; the admin gives it to the moderator. The account answers with `mustChangePassword: true`: at the first login the moderator must set a new password with PATCH /api/auth/change-password (ACC-08), and the backend enforces it: until the password is changed, every route except GET /api/auth/me and PATCH /api/auth/change-password answers 403 "You must change your temporary password first". An airline or hotel may have several moderators.',
  })
  @ApiCreatedResponse({
    description: 'The moderator account was created',
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'A field is invalid or missing: the role is not a moderator role, the email is not an email, the temporary password breaks the rule, or `providerId` is not the id of an existing airline (airline moderator) or hotel (hotel moderator). `errors` names each field.',
  })
  @ApiConflictResponse({ description: 'The email is already registered' })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  createModerator(
    @Body() dto: CreateModeratorDto,
    @CurrentUser('id') adminId: string,
  ): Promise<UserResponseDto> {
    return this.adminService.createModerator(dto, adminId);
  }

  @Patch('accounts/:id/suspend')
  @ApiOperation({
    summary: 'Suspend a registered user or a moderator (ACC-15, ACC-16)',
    description:
      'Admin only. Suspends an active `user`, `airline_moderator` or `hotel_moderator` account: it cannot log in or refresh (403 "Your account is suspended"), and every session of the account ends at once. Its bookings stay valid and its content stays visible (hiding content is GEN-10). A moderator also gets an in-app notification; the airline or hotel it manages stays active (deactivating a provider is PATCH /api/admin/providers/:type/:id/deactivate). An administrator cannot be suspended.',
  })
  @ApiParam({
    name: 'id',
    description: 'The id of the account',
    example: '6740f1c2a4b5c6d7e8f90123',
  })
  @ApiOkResponse({
    description: 'The account is suspended',
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({ description: 'The id is not a valid id' })
  @ApiForbiddenResponse({
    description:
      'The caller is not an administrator or is suspended, or the account is an administrator',
  })
  @ApiNotFoundResponse({ description: 'Account not found' })
  @ApiConflictResponse({
    description:
      'The account is already suspended, is deactivated (ACC-12), or was changed by another request',
  })
  suspend(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser('id') adminId: string,
  ): Promise<UserResponseDto> {
    return this.adminService.suspend(id, adminId);
  }

  @Patch('accounts/:id/reactivate')
  @ApiOperation({
    summary: 'Reactivate a suspended user or moderator (ACC-15, ACC-16)',
    description:
      'Admin only. Makes a suspended `user`, `airline_moderator` or `hotel_moderator` account active again, so it can log in. Sessions ended by the suspension stay ended: the account logs in again.',
  })
  @ApiParam({
    name: 'id',
    description: 'The id of the account',
    example: '6740f1c2a4b5c6d7e8f90123',
  })
  @ApiOkResponse({
    description: 'The account is active again',
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({ description: 'The id is not a valid id' })
  @ApiForbiddenResponse({
    description:
      'The caller is not an administrator or is suspended, or the account is an administrator',
  })
  @ApiNotFoundResponse({ description: 'Account not found' })
  @ApiConflictResponse({
    description:
      'The account is not suspended, is deactivated (ACC-12), or was changed by another request',
  })
  reactivate(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser('id') adminId: string,
  ): Promise<UserResponseDto> {
    return this.adminService.reactivate(id, adminId);
  }

  @Post('users/:id/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Reset a user's or moderator's password (ACC-07a)",
    description:
      'Admin only. Sets the temporary password the admin chose; the admin gives it to the account owner. The account keeps its role and status, any login lockout (ACC-05) is cleared, every session of the account ends at once (its access and refresh cookies get 401), and `mustChangePassword` becomes true: at the next login the owner must set a new password with PATCH /api/auth/change-password (ACC-08), and the backend enforces it: until the password is changed, every route except GET /api/auth/me and PATCH /api/auth/change-password answers 403 "You must change your temporary password first". The password of an administrator cannot be reset here.',
  })
  @ApiParam({
    name: 'id',
    description: 'The id of the account',
    example: '6740f1c2a4b5c6d7e8f90123',
  })
  @ApiOkResponse({
    description: 'The password was reset',
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The id is not a valid id, the temporary password breaks the password rule, or the body has a field that is not allowed',
  })
  @ApiForbiddenResponse({
    description:
      'The caller is not an administrator, the caller is suspended, or the account is an administrator',
  })
  @ApiNotFoundResponse({ description: 'Account not found' })
  resetPassword(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser('id') adminId: string,
  ): Promise<UserResponseDto> {
    return this.adminService.resetPassword(id, dto, adminId);
  }

  // ---- Providers (ACC-15) ----

  @Get('providers')
  @ApiOperation({
    summary: 'List all airlines and hotels (ACC-15, ACC-13)',
    description:
      'Admin only, read only. Every airline and hotel in one list, active and deactivated, by name (the letter case does not matter), then type, then id, 10 per page by default (GEN-05). Each item has the `type`, `id`, `name` and `active`, plus the `code` of an airline or the `cityId` and `countryCode` of a hotel. Use the `id` as `providerId` of POST /api/admin/moderators, or in PATCH /api/admin/providers/:type/:id/deactivate and /reactivate. `type` (airline or hotel) and `active` (true or false) filter; `search` matches part of the name, or of the code of an airline, in any letter case. All given filters must match. An empty result is `items: []`.',
  })
  @ApiPaginatedResponse(ProviderListItemResponseDto)
  @ApiBadRequestResponse({
    description:
      '`page`, `limit`, `type`, `active` or `search` is invalid, or the query has a parameter that is not allowed',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  listProviders(
    @Query() query: ListProvidersQueryDto,
  ): Promise<PaginatedResponse<ProviderListItemResponseDto>> {
    return this.adminProvidersService.list(query);
  }

  @Patch('providers/:type/:id/deactivate')
  @ApiOperation({
    summary: 'Deactivate a hotel or airline (ACC-15)',
    description:
      'Admin only. Sets `active: false` on the hotel or airline: it is hidden from search and cannot be booked, while its existing confirmed bookings remain valid. Its moderator accounts are not suspended (that is PATCH /api/admin/accounts/:id/suspend). Its moderators and the travellers who have a confirmed booking with it that is not over yet each get one in-app notification, with no link. Nothing is cancelled or refunded: a hold taken before the deactivation can still be paid, while new holds and reservations are refused.',
  })
  @ApiParam({ name: 'type', enum: ProviderType, example: ProviderType.Hotel })
  @ApiParam({
    name: 'id',
    description: 'The id of the hotel or airline',
    example: '6740f1c2a4b5c6d7e8f90abc',
  })
  @ApiOkResponse({
    description: 'The provider is deactivated',
    type: ProviderStatusResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The type is not `hotel` or `airline`, or the id is not a valid id',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  @ApiNotFoundResponse({ description: 'Hotel or airline not found' })
  @ApiConflictResponse({
    description:
      'The provider is already deactivated, or was changed by another request',
  })
  deactivateProvider(
    @Param('type', PROVIDER_TYPE_PIPE) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser('id') adminId: string,
  ): Promise<ProviderStatusResponseDto> {
    return this.adminService.deactivateProvider(type, id, adminId);
  }

  @Patch('providers/:type/:id/reactivate')
  @ApiOperation({
    summary: 'Reactivate a hotel or airline (ACC-15)',
    description:
      'Admin only. Sets `active: true` on a deactivated hotel or airline, so it can be found and booked again.',
  })
  @ApiParam({ name: 'type', enum: ProviderType, example: ProviderType.Hotel })
  @ApiParam({
    name: 'id',
    description: 'The id of the hotel or airline',
    example: '6740f1c2a4b5c6d7e8f90abc',
  })
  @ApiOkResponse({
    description: 'The provider is active again',
    type: ProviderStatusResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The type is not `hotel` or `airline`, or the id is not a valid id',
  })
  @ApiForbiddenResponse({
    description: 'The caller is not an administrator, or is suspended',
  })
  @ApiNotFoundResponse({ description: 'Hotel or airline not found' })
  @ApiConflictResponse({
    description:
      'The provider is not deactivated, or was changed by another request',
  })
  reactivateProvider(
    @Param('type', PROVIDER_TYPE_PIPE) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser('id') adminId: string,
  ): Promise<ProviderStatusResponseDto> {
    return this.adminService.reactivateProvider(type, id, adminId);
  }
}
