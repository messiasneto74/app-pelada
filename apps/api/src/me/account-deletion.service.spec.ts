import { pickSuccessor } from './account-deletion.service';

describe('pickSuccessor (#280)', () => {
  const d = (s: string) => new Date(s);

  it('prefere organizador a jogador mais antigo', () => {
    expect(
      pickSuccessor(
        [
          { userId: 'eu', role: 'ORGANIZADOR', joinedAt: d('2025-01-01') },
          { userId: 'j', role: 'JOGADOR', joinedAt: d('2025-02-01') },
          { userId: 'o', role: 'ORGANIZADOR', joinedAt: d('2026-01-01') },
        ],
        'eu',
      ),
    ).toBe('o');
  });

  it('entre jogadores, o mais antigo', () => {
    expect(
      pickSuccessor(
        [
          { userId: 'b', role: 'JOGADOR', joinedAt: d('2026-03-01') },
          { userId: 'a', role: 'JOGADOR', joinedAt: d('2026-01-01') },
        ],
        'eu',
      ),
    ).toBe('a');
  });

  it('ninguém além de quem sai: null', () => {
    expect(pickSuccessor([{ userId: 'eu', role: 'ORGANIZADOR', joinedAt: d('2025-01-01') }], 'eu')).toBeNull();
  });
});
