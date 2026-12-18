import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { browserLocale } from '../lib/locale';

export default async function Page() {
  const request = await headers();
  redirect('/' + browserLocale(request.get('accept-language')));
}
