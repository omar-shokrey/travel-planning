import { getModelToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { Types, type Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import './support/auth-env';
import { AppModule } from './../src/app.module';
import { configureApp, setupSwagger } from './../src/app.setup';
import { LOGIN_REQUIRED_MESSAGE } from './../src/auth/auth.constants';
import { BlogPost } from './../src/blog/models/blog-post.schema';
import { PostModeration } from './../src/blog/models/post-moderation.enum';
import { PostStatus } from './../src/blog/models/post-status.enum';
import { ACCESS_TOKEN_COOKIE } from './../src/common/constants/cookies';
import { Role } from './../src/common/enums/role.enum';
import { UserStatus } from './../src/common/enums/user-status.enum';
import { User } from './../src/users/models/user.schema';
import { deleteSessionsOf } from './support/delete-sessions';

const PASSWORD = 'Passw0rdOK';
const BODY = 'The whole text of the post, which a list never shows.';

/** The value of one cookie in the `Set-Cookie` lines of a response, or undefined. */
function cookieValue(
  response: { headers: Record<string, unknown> },
  name: string,
): string | undefined {
  const header = response.headers['set-cookie'];
  const lines = Array.isArray(header)
    ? header.filter((line): line is string => typeof line === 'string')
    : [];
  const line = lines.find((candidate) => candidate.startsWith(`${name}=`));
  return line?.slice(name.length + 1).split(';')[0];
}

/**
 * BLG-04: `GET /api/posts/mine/:id` returns one of the caller's own posts in
 * any status, with its body, so the editor can open a draft. The records are
 * made straight in the "-test" database and deleted by id.
 */
describe('GET /api/posts/mine/:id (e2e, BLG-04)', () => {
  let app: NestExpressApplication;
  let users: Model<User>;
  let posts: Model<BlogPost>;
  const createdUserIds: string[] = [];
  const createdPostIds: string[] = [];
  const cookies = new Map<string, string>();
  const ids = new Map<string, string>();
  const postIds = new Map<string, string>();

  const readMine = (id: string, who: string | null) => {
    const call = request(app.getHttpServer()).get(`/api/posts/mine/${id}`);
    return who ? call.set('Cookie', cookies.get(who) ?? '') : call;
  };
  const readPublic = (id: string) =>
    request(app.getHttpServer()).get(`/api/posts/${id}`);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    setupSwagger(app);
    await app.init();
    users = app.get<Model<User>>(getModelToken(User.name));
    posts = app.get<Model<BlogPost>>(getModelToken(BlogPost.name));

    // One insertMany per collection: single creates in a row have stalled
    // against the Atlas test database.
    const passwordHash = await hash(PASSWORD, 4);
    const accounts: [string, Role][] = [
      ['author', Role.User],
      ['other', Role.User],
      ['admin', Role.Admin],
      ['hotelModerator', Role.HotelModerator],
      ['airlineModerator', Role.AirlineModerator],
    ];
    const insertedUsers = await users.insertMany(
      accounts.map(([label, role]) => ({
        name: `BLG-04 ${label}`,
        email: `blg04-${label}-${randomUUID()}@example.com`,
        passwordHash,
        role,
        status: UserStatus.Active,
        consentAcceptedAt: new Date(),
      })),
    );
    for (const [index, user] of insertedUsers.entries()) {
      const label = accounts[index][0];
      createdUserIds.push(user._id.toString());
      ids.set(label, user._id.toString());
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: user.email, password: PASSWORD });
      expect(login.status).toBe(200);
      cookies.set(
        label,
        `${ACCESS_TOKEN_COOKIE}=${cookieValue(login, ACCESS_TOKEN_COOKIE)}`,
      );
    }

    const author = new Types.ObjectId(ids.get('author'));
    const stored: [string, Partial<BlogPost>][] = [
      [
        'draft',
        {
          authorId: author,
          title: 'My draft',
          body: BODY,
          status: PostStatus.Draft,
          tags: ['cairo', 'food'],
        },
      ],
      [
        'published',
        {
          authorId: author,
          title: 'My published post',
          body: BODY,
          status: PostStatus.Published,
          publishedAt: new Date('2026-11-16T09:00:00.000Z'),
        },
      ],
      [
        'hidden',
        {
          authorId: author,
          title: 'My post an admin hid',
          body: BODY,
          status: PostStatus.Published,
          publishedAt: new Date('2026-11-16T09:00:00.000Z'),
          moderation: PostModeration.Hidden,
        },
      ],
      [
        'theirs',
        {
          authorId: new Types.ObjectId(ids.get('other')),
          title: 'Not mine',
          body: BODY,
          status: PostStatus.Published,
          publishedAt: new Date('2026-11-16T09:00:00.000Z'),
        },
      ],
    ];
    const insertedPosts = await posts.insertMany(stored.map(([, doc]) => doc));
    for (const [index, post] of insertedPosts.entries()) {
      createdPostIds.push(post._id.toString());
      postIds.set(stored[index][0], post._id.toString());
    }
  });

  afterAll(async () => {
    for (const id of createdPostIds) {
      await posts.findByIdAndDelete(id);
    }
    for (const id of createdUserIds) {
      await deleteSessionsOf(app, id);
    }
    for (const id of createdUserIds) {
      await users.findByIdAndDelete(id);
    }
    await app.close();
  });

  describe('my own posts', () => {
    it('returns my draft with its body, which GET /api/posts/:id and the list refuse', async () => {
      const response = await readMine(postIds.get('draft') as string, 'author');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: postIds.get('draft'),
        authorId: ids.get('author'),
        title: 'My draft',
        body: BODY,
        status: 'draft',
        tags: ['cairo', 'food'],
        images: [],
        itineraryId: null,
        createdAt: expect.stringMatching(/Z$/),
        updatedAt: expect.stringMatching(/Z$/),
      });
      expect(response.body).not.toHaveProperty('publishedAt');
    });

    it('returns my published post with its body and its publication date', async () => {
      const response = await readMine(
        postIds.get('published') as string,
        'author',
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: postIds.get('published'),
        title: 'My published post',
        body: BODY,
        status: 'published',
        publishedAt: '2026-11-16T09:00:00.000Z',
      });
    });

    it('returns a post an admin hid, so its author can still open it (GEN-10)', async () => {
      const response = await readMine(
        postIds.get('hidden') as string,
        'author',
      );

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: postIds.get('hidden'),
        body: BODY,
      });
    });

    it('returns the same answer as PATCH /api/posts/:id gives after an edit', async () => {
      const edited = await request(app.getHttpServer())
        .patch(`/api/posts/${postIds.get('draft')}`)
        .set('Cookie', cookies.get('author') ?? '')
        .send({ title: 'My edited draft' });
      expect(edited.status).toBe(200);

      const response = await readMine(postIds.get('draft') as string, 'author');

      expect(response.body).toEqual(edited.body);
      expect(response.body.title).toBe('My edited draft');
    });
  });

  describe('the public route is unchanged', () => {
    it('still answers 404 to a guest for a draft', async () => {
      expect((await readPublic(postIds.get('draft') as string)).status).toBe(
        404,
      );
    });

    it('still answers 404 to a guest for a post an admin hid', async () => {
      expect((await readPublic(postIds.get('hidden') as string)).status).toBe(
        404,
      );
    });

    it('still answers a published post that is not hidden', async () => {
      const response = await readPublic(postIds.get('published') as string);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(postIds.get('published'));
    });
  });

  describe('who may read', () => {
    it('answers 403 for another author’s post, and never shows its body', async () => {
      const response = await readMine(
        postIds.get('theirs') as string,
        'author',
      );

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('You can only change your own posts');
      expect(JSON.stringify(response.body)).not.toContain(BODY);
    });

    it('answers 404 for a post that does not exist', async () => {
      const response = await readMine(
        new Types.ObjectId().toString(),
        'author',
      );

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Post not found');
    });

    it('answers 400 for an id that is not an id', async () => {
      const response = await readMine('not-an-id', 'author');

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        'id must be a valid id (24 hexadecimal characters)',
      );
    });

    it.each(['admin', 'hotelModerator', 'airlineModerator'])(
      'answers 403 to %s: staff have no posts',
      async (who) => {
        const response = await readMine(postIds.get('draft') as string, who);

        expect(response.status).toBe(403);
        expect(JSON.stringify(response.body)).not.toContain(BODY);
      },
    );

    it('answers 401 to a guest', async () => {
      const response = await readMine(postIds.get('draft') as string, null);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(LOGIN_REQUIRED_MESSAGE);
    });
  });

  describe('Swagger', () => {
    it('documents the route with the post DTO and every answer', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      const route = response.body.paths['/api/posts/mine/{id}'].get;
      expect(route.summary).toBe(
        'Read one of my posts, in any status (BLG-04)',
      );
      expect(JSON.stringify(route.responses['200'])).toContain(
        '#/components/schemas/PostResponseDto',
      );
      expect(Object.keys(route.responses)).toEqual(
        expect.arrayContaining(['200', '400', '401', '403', '404']),
      );
      expect(
        (route.parameters as { name: string; in: string }[]).map(
          (parameter) => `${parameter.in}:${parameter.name}`,
        ),
      ).toEqual(['path:id']);
    });
  });
});
