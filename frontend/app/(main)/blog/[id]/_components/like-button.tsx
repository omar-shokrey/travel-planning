'use client';

import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';

/**
 * BLG-06: one like per user. The button starts from `likedByMe` of the post
 * page. If that is out of date (the reader liked or unliked in another tab),
 * the API answers 409 and the button turns into the other action.
 */
export function LikeButton({
  postId,
  initialCount,
  initialLiked,
  path,
  signedIn,
}: {
  postId: string;
  initialCount: number;
  /** `likedByMe` of the post page: false for a guest. */
  initialLiked: boolean;
  path: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [pending, setPending] = useState(false);
  const url = `/posts/${encodeURIComponent(postId)}/like`;

  async function toggle() {
    if (!signedIn) {
      router.push(loginPath(path));
      return;
    }
    setPending(true);
    try {
      const { data } = liked
        ? await api.delete<Schemas['LikeResponseDto']>(url)
        : await api.post<Schemas['LikeResponseDto']>(url);
      setLiked(data.liked);
      setCount(data.likeCount);
    } catch (error) {
      const failure = toApiError(error);
      if (failure.status === 409) {
        // Already liked (or already not liked): show the other action.
        setLiked(!liked);
        toast(
          liked ? 'You had not liked this post' : 'You already like this post',
        );
      } else {
        toast(failure.message, 'error');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant={liked ? 'primary' : 'secondary'}
      loading={pending}
      aria-pressed={liked}
      onClick={() => void toggle()}
    >
      <Heart className={liked ? 'size-4 fill-current' : 'size-4'} aria-hidden />
      {liked ? 'Remove like' : 'Like'} · {count}
    </Button>
  );
}
