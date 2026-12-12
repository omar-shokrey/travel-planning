import { getModelToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { Types, type Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import './support/auth-env';
import { PROVIDER_ACTIVE_MESSAGE } from './../src/admin/admin.constants';
import { AppModule } from './../src/app.module';
import { configureApp, setupSwagger } from './../src/app.setup';
import { LOGIN_REQUIRED_MESSAGE } from './../src/auth/auth.constants';
import { ACCESS_TOKEN_COOKIE } from './../src/common/constants/cookies';
import { ProviderType } from './../src/common/enums/provider-type.enum';
import { Role } from './../src/common/enums/role.enum';
import { UserStatus } from './../src/common/enums/user-status.enum';
import { Airline } from './../src/flights/models/airline.schema';
import { Hotel } from './../src/hotels/models/hotel.schema';
import { User } from './../src/users/models/user.schema';
import { deleteSessionsOf } from './support/delete-sessions';

const PASSWORD = 'Passw0rdOK';
const ROUTE = '/api/admin/providers';

/**
 * A word only this run puts in its provider names. Every list below searches
 * for it, so providers left by other tests never change the result.
 */
const RUN = `acc15${randomUUID().slice(0, 8)}`;

/** The access cookie of a login response, ready for a `Cookie` header. */
function accessCookie(response: { headers: Record<string, unknown> }): string {
  const header = response.headers['set-cookie'];
  const lines = Array.isArray(header)
    ? header.filter((line): line is string => typeof line === 'string')
    : [];
  const line = lines.find((candidate) =>
    candidate.startsWith(`${ACCESS_TOKEN_COOKIE}=`),
  );
  return line?.split(';')[0] ?? '';
}

interface Listed {
  type: string;
  id: string;
  name: string;
  active: boolean;
}

describe('GET /api/admin/providers (e2e, ACC-15)', () => {
  let app: NestExpressApplication;
  let users: Model<User>;
  let airlines: Model<Airline>;
  let hotels: Model<Hotel>;
  /** What these tests created. Each record is deleted by id at the end. */
  const userIds: string[] = [];
  const cookies = new Map<Role, string>();

  // By name without the letter case: alpha, Bravo, charlie, Delta. With it,
  // the two capital letters would come first.
  const alpha = {
    _id: new Types.ObjectId(),
    name: `${RUN} alpha (Air)`,
    code: `Q${randomUUID().slice(0, 6).toUpperCase()}`,
    logo: 'acc15-logo.png',
    active: true,
  };
  const charlie = {
    _id: new Types.ObjectId(),
    name: `${RUN} charlie Air`,
    code: `Q${randomUUID().slice(0, 6).toUpperCase()}`,
    logo: 'acc15-logo.png',
    active: false,
  };
  const hotelFields = {
    addressLine: '1 Test Street',
    cityId: 'acc15-city',
    countryCode: 'EG',
    description: 'A hotel created by the ACC-15 provider list e2e test.',
    starClass: 3,
  };
  const bravo = {
    _id: new Types.ObjectId(),
    name: `${RUN} Bravo Hotel`,
    active: true,
    ...hotelFields,
  };
  const delta = {
    _id: new Types.ObjectId(),
    name: `${RUN} Delta Hotel`,
    active: false,
    ...hotelFields,
  };

  const list = (query: Record<string, string>, role: Role = Role.Admin) =>
    request(app.getHttpServer())
      .get(ROUTE)
      .query(query)
      .set('Cookie', cookies.get(role) ?? '');

  /** The second word of each name: alpha, Bravo, charlie or Delta. */
  const names = (body: { items: Listed[] }) =>
    body.items.map((item) => item.name.split(' ')[1]);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    setupSwagger(app);
    await app.init();

    users = app.get<Model<User>>(getModelToken(User.name));
    airlines = app.get<Model<Airline>>(getModelToken(Airline.name));
    hotels = app.get<Model<Hotel>>(getModelToken(Hotel.name));

    // One insertMany per collection, and not in the order of the names.
    await airlines.insertMany([charlie, alpha]);
    await hotels.insertMany([delta, bravo]);

    const passwordHash = await hash(PASSWORD, 4);
    const seeds: [Role, object | undefined][] = [
      [Role.Admin, undefined],
      [Role.User, undefined],
      [
        Role.AirlineModerator,
        { providerType: ProviderType.Airline, providerId: alpha._id },
      ],
      [
        Role.HotelModerator,
        { providerType: ProviderType.Hotel, providerId: bravo._id },
      ],
    ];
    const inserted = await users.insertMany(
      seeds.map(([role, assignment]) => ({
        name: `ACC-15 ${role}`,
        email: `${RUN}-${role}@example.com`,
        passwordHash,
        role,
        status: UserStatus.Active,
        consentAcceptedAt: new Date(),
        ...(assignment && { assignment }),
      })),
    );
    userIds.push(...inserted.map((user) => user._id.toString()));
    for (const user of inserted) {
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: user.email, password: PASSWORD });
      expect(login.status).toBe(200);
      cookies.set(user.role, accessCookie(login));
    }
  });

  afterAll(async () => {
    for (const id of userIds) {
      await deleteSessionsOf(app, id);
      await users.findByIdAndDelete(id);
    }
    for (const { _id } of [alpha, charlie]) {
      await airlines.findByIdAndDelete(_id);
    }
    for (const { _id } of [bravo, delta]) {
      await hotels.findByIdAndDelete(_id);
    }
    await app.close();
  });

  describe('the list', () => {
    it('lists airlines and hotels, active and not, by name in any letter case', async () => {
      const response = await list({ search: RUN });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        items: [
          {
            type: 'airline',
            id: alpha._id.toString(),
            name: alpha.name,
            active: true,
            code: alpha.code,
          },
          {
            type: 'hotel',
            id: bravo._id.toString(),
            name: bravo.name,
            active: true,
            cityId: 'acc15-city',
            countryCode: 'EG',
          },
          {
            type: 'airline',
            id: charlie._id.toString(),
            name: charlie.name,
            active: false,
            code: charlie.code,
          },
          {
            type: 'hotel',
            id: delta._id.toString(),
            name: delta.name,
            active: false,
            cityId: 'acc15-city',
            countryCode: 'EG',
          },
        ],
        meta: { page: 1, limit: 10, total: 4, totalPages: 1 },
      });
    });

    it('pages through airlines and hotels together', async () => {
      const first = await list({ search: RUN, limit: '3' });
      const second = await list({ search: RUN, limit: '3', page: '2' });

      expect(names(first.body)).toEqual(['alpha', 'Bravo', 'charlie']);
      expect(names(second.body)).toEqual(['Delta']);
      expect(second.body.meta).toEqual({
        page: 2,
        limit: 3,
        total: 4,
        totalPages: 2,
      });
    });

    it('answers an empty page after the last one', async () => {
      const response = await list({ search: RUN, page: '9' });

      expect(response.status).toBe(200);
      expect(response.body.items).toEqual([]);
      expect(response.body.meta.total).toBe(4);
    });
  });

  describe('search and filters', () => {
    it.each([
      ['type=airline', { type: 'airline' }, ['alpha', 'charlie']],
      ['type=hotel', { type: 'hotel' }, ['Bravo', 'Delta']],
      ['active=true', { active: 'true' }, ['alpha', 'Bravo']],
      ['active=false', { active: 'false' }, ['charlie', 'Delta']],
      [
        'type=hotel and active=false',
        { type: 'hotel', active: 'false' },
        ['Delta'],
      ],
    ] as [string, Record<string, string>, string[]][])(
      'filters by %s',
      async (_name, query, expected) => {
        const response = await list({ search: RUN, ...query });

        expect(response.status).toBe(200);
        expect(names(response.body)).toEqual(expected);
        expect(response.body.meta.total).toBe(expected.length);
      },
    );

    it('searches part of the name, in any letter case', async () => {
      const response = await list({
        search: `${RUN.slice(2).toUpperCase()} bRAVO`,
      });

      expect(names(response.body)).toEqual(['Bravo']);
    });

    it('searches the code of an airline, in any letter case', async () => {
      const response = await list({ search: charlie.code.toLowerCase() });

      expect(names(response.body)).toEqual(['charlie']);
    });

    it('treats the search as plain text, not as a pattern', async () => {
      const bracket = await list({ search: `${RUN} alpha (` });
      const wildcard = await list({ search: `${RUN}.*` });

      expect(bracket.status).toBe(200);
      expect(names(bracket.body)).toEqual(['alpha']);
      expect(wildcard.status).toBe(200);
      expect(wildcard.body).toEqual({
        items: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });
    });
  });

  describe('a refused list', () => {
    it('answers 400 when active is not true or false', async () => {
      const response = await list({ active: 'maybe' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual([
        { field: 'active', messages: [PROVIDER_ACTIVE_MESSAGE] },
      ]);
    });

    it.each([
      ['a type that does not exist', { type: 'train' }],
      ['a page size over 50', { limit: '51' }],
      ['a parameter that is not allowed', { sort: 'name' }],
    ] as [string, Record<string, string>][])(
      'answers 400 for %s',
      async (_name, query) => {
        const response = await list(query);

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
      },
    );

    it.each([Role.User, Role.AirlineModerator, Role.HotelModerator])(
      'is closed to the role %s',
      async (role) => {
        expect((await list({ search: RUN }, role)).status).toBe(403);
      },
    );

    it('needs a login', async () => {
      const response = await request(app.getHttpServer()).get(ROUTE);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(LOGIN_REQUIRED_MESSAGE);
    });
  });

  describe('Swagger', () => {
    it('documents the route, its filters and its answers', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      const route = response.body.paths[ROUTE].get;
      const parameters = (route.parameters as { name: string }[]).map(
        (parameter) => parameter.name,
      );
      expect(parameters.sort()).toEqual([
        'active',
        'limit',
        'page',
        'search',
        'type',
      ]);
      expect(Object.keys(route.responses)).toEqual(
        expect.arrayContaining(['200', '400', '401', '403']),
      );
    });
  });
});
