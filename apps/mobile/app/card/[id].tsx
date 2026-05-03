import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Spinner } from 'heroui-native/spinner';

import { getDeviceId } from '../../lib/device-id';
import { supabase } from '../../lib/supabase';

export default function CardDetailRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();

  useEffect(() => {
    async function redirect() {
        if (!supabase) {
          router.back();
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        const deviceId = user ? null : await getDeviceId();
        const { data } = await supabase.rpc('get_card_redirect_target', {
          p_card_id: id,
          p_device_id: deviceId,
        });

        const businessId = Array.isArray(data) && data[0] && 'business_id' in data[0]
          ? String(data[0].business_id)
          : undefined;

        if (businessId) {
          router.replace({ pathname: '/shop/[id]', params: { id: businessId } });
      } else {
        router.back();
      }
    }

    redirect();
  }, [id]);

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <Spinner size="lg" />
    </View>
  );
}
