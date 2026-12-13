import { Reflector } from '@nestjs/core';
import { OPTIONAL_LOGIN_KEY, OptionalLogin } from './optional-login.decorator';

class SomeController {
  @OptionalLogin()
  marked(): string {
    return 'ok';
  }

  plain(): string {
    return 'ok';
  }
}

describe('@OptionalLogin() (BLG-06)', () => {
  const reflector = new Reflector();

  it('marks a handler, and the guard can read it', () => {
    expect(
      reflector.get<boolean>(
        OPTIONAL_LOGIN_KEY,
        SomeController.prototype.marked,
      ),
    ).toBe(true);
  });

  it('leaves a handler without it unmarked', () => {
    expect(
      reflector.get<boolean | undefined>(
        OPTIONAL_LOGIN_KEY,
        SomeController.prototype.plain,
      ),
    ).toBeUndefined();
  });
});
