import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, Text, Pressable, KeyboardAvoidingView, Platform, TextInput, Keyboard } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Alert } from 'heroui-native/alert';
import { Avatar } from 'heroui-native/avatar';
import { Button } from 'heroui-native/button';
import { Card } from 'heroui-native/card';
import { Input } from 'heroui-native/input';
import { Label } from 'heroui-native/label';
import { Separator } from 'heroui-native/separator';
import { Spinner } from 'heroui-native/spinner';
import { TextField } from 'heroui-native/text-field';
import { useToast } from 'heroui-native/toast';
import { useThemeColor } from '@/hooks/useThemeColor';
import { showAuthErrorToast } from '../lib/auth-error-toast';
import {
  X,
  Globe,
  CaretRight,
  Info,
  SignOut,
  EnvelopeSimple,
  Lock,
  User,
  Trash,
  WarningCircle,
} from 'phosphor-react-native';

import { useAuth } from '../hooks/useAuth';
import {
  clearLocalAccountState,
  deleteAccount,
  getAccountDeletionErrorMessage,
  hasOwnedBusiness,
} from '../lib/account-deletion';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { user, signIn, signUp, signOut } = useAuth();

  const initialSignUp = params.mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isSignUp, setIsSignUp] = useState(initialSignUp);
  const [submitting, setSubmitting] = useState(false);
  const [isBusinessOwner, setIsBusinessOwner] = useState<boolean | null>(null);
  const [ownerCheckLoading, setOwnerCheckLoading] = useState(false);
  const [ownerCheckError, setOwnerCheckError] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const { toast } = useToast();

  const mutedColor = useThemeColor('muted');
  const dangerForeground = useThemeColor('danger-foreground');

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) return;
    if (!email || !password) return;
    if (isSignUp && password.length < 8) {
      toast.show({
        variant: 'warning',
        label: t('auth.errors.weakPassword'),
        duration: 3500,
        placement: 'top',
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    Keyboard.dismiss();

    try {
      if (isSignUp) {
        await signUp(email, password, name || undefined);
      } else {
        await signIn(email, password);
      }
      toast.show({
        variant: 'success',
        label: t(isSignUp ? 'auth.welcomeNew' : 'auth.welcomeBack'),
        duration: 2500,
        placement: 'top',
      });
    } catch (err) {
      showAuthErrorToast({
        err,
        context: isSignUp ? 'signup' : 'signin',
        toast,
        t,
        onRetry: () => {
          void handleSubmit();
        },
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
  };

  useEffect(() => {
    let active = true;

    async function loadOwnership() {
      if (!user) {
        setIsBusinessOwner(null);
        setOwnerCheckError(null);
        setOwnerCheckLoading(false);
        return;
      }

      setOwnerCheckLoading(true);
      setOwnerCheckError(null);
      try {
        const owns = await hasOwnedBusiness(user.id);
        if (active) setIsBusinessOwner(owns);
      } catch (err) {
        if (active) {
          setIsBusinessOwner(null);
          setOwnerCheckError(err instanceof Error ? err.message : 'Unable to verify account type.');
        }
      } finally {
        if (active) setOwnerCheckLoading(false);
      }
    }

    void loadOwnership();

    return () => {
      active = false;
    };
  }, [user]);

  const handleDeleteAccount = async () => {
    if (!deletePassword || deleteConfirmation !== 'DELETE') {
      setDeleteError('Enter your password and type DELETE to continue.');
      return;
    }

    setDeleteError(null);
    setDeleteSubmitting(true);

    try {
      await deleteAccount({ password: deletePassword, platform: 'mobile' });
      await clearLocalAccountState();
      router.back();
    } catch (err) {
      setDeleteError(getAccountDeletionErrorMessage(err));
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
      testID="profile-screen"
    >
      <View className="flex-row items-center justify-between px-4 py-3">
        <Text className="text-xl font-semibold text-foreground">{t('profile.title')}</Text>
        <Button
          testID="close-profile-button"
          variant="ghost"
          size="sm"
          onPress={() => router.back()}
          accessibilityLabel={t('common.close')}
        >
          <X size={22} color={mutedColor} />
        </Button>
      </View>

      <Separator />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {user ? (
          <View className="gap-5">
            <Card>
              <Card.Body>
                <View className="items-center gap-3">
                  <Avatar size="lg" alt="User avatar">
                    <Avatar.Fallback>{user.email?.charAt(0)?.toUpperCase() ?? 'U'}</Avatar.Fallback>
                  </Avatar>
                  <Text className="text-lg font-medium text-foreground">{user.email}</Text>
                </View>
              </Card.Body>
            </Card>

            <View className="rounded-xl border border-separator overflow-hidden">
              <Pressable className="flex-row items-center px-4 py-3 gap-3">
                <Globe size={20} color={mutedColor} />
                <View className="flex-1">
                  <Text className="font-medium text-foreground">{t('profile.language')}</Text>
                  <Text className="text-sm text-muted">English</Text>
                </View>
                <CaretRight size={18} color={mutedColor} />
              </Pressable>
              <Separator />
              <Pressable className="flex-row items-center px-4 py-3 gap-3">
                <Info size={20} color={mutedColor} />
                <View className="flex-1">
                  <Text className="font-medium text-foreground">{t('profile.about')}</Text>
                  <Text className="text-sm text-muted">BonusCard v1.0</Text>
                </View>
                <CaretRight size={18} color={mutedColor} />
              </Pressable>
            </View>

            <Button
              testID="profile-sign-out-button"
              variant="danger"
              className="w-full"
              onPress={handleSignOut}
            >
              <SignOut size={18} color={dangerForeground} />
              <Button.Label>{t('profile.signOut')}</Button.Label>
            </Button>

            <Card className="border border-danger/30 bg-danger/10">
              <Card.Body>
                <View className="gap-4">
                  <View className="flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-full items-center justify-center bg-danger/20">
                      <Trash size={18} color={dangerForeground} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-base font-semibold text-foreground">
                        {t('profile.deleteTitle')}
                      </Text>
                      <Text className="text-sm text-muted">{t('profile.deleteDescription')}</Text>
                    </View>
                  </View>

                  {ownerCheckLoading ? (
                    <Text className="text-sm text-muted">{t('profile.deleteLoading')}</Text>
                  ) : ownerCheckError ? (
                    <View className="gap-3">
                      <Alert status="danger">
                        <Alert.Indicator />
                        <Alert.Content>
                          <Alert.Description>{ownerCheckError}</Alert.Description>
                        </Alert.Content>
                      </Alert>
                      <Button variant="danger" className="w-full" isDisabled>
                        <Trash size={18} color={dangerForeground} />
                        <Button.Label>{t('profile.deleteButton')}</Button.Label>
                      </Button>
                    </View>
                  ) : isBusinessOwner ? (
                    <View className="gap-3">
                      <View className="flex-row gap-3 items-start rounded-2xl bg-danger/20 px-4 py-3">
                        <WarningCircle
                          size={20}
                          color={dangerForeground}
                          style={{ marginTop: 1 }}
                        />
                        <Text className="flex-1 text-sm text-danger">
                          {t('profile.deleteBlockedOwner')}
                        </Text>
                      </View>
                      <Button variant="danger" className="w-full" isDisabled>
                        <Trash size={18} color={dangerForeground} />
                        <Button.Label>{t('profile.deleteOnWeb')}</Button.Label>
                      </Button>
                    </View>
                  ) : (
                    <View className="gap-4">
                      {deleteError && (
                        <Alert status="danger">
                          <Alert.Indicator />
                          <Alert.Content>
                            <Alert.Description>{deleteError}</Alert.Description>
                          </Alert.Content>
                        </Alert>
                      )}

                      <TextField>
                        <Label>{t('profile.deletePasswordLabel')}</Label>
                        <View className="w-full relative">
                          <View
                            className="absolute left-3 top-1/2 -translate-y-1/2 z-10"
                            pointerEvents="none"
                          >
                            <Lock size={18} color={mutedColor} />
                          </View>
                          <Input
                            placeholder={t('profile.deletePasswordPlaceholder')}
                            value={deletePassword}
                            onChangeText={setDeletePassword}
                            secureTextEntry
                            autoCapitalize="none"
                            autoComplete="password"
                            className="pl-10"
                          />
                        </View>
                      </TextField>

                      <TextField>
                        <Label>{t('profile.deleteConfirmLabel')}</Label>
                        <View className="w-full relative">
                          <View
                            className="absolute left-3 top-1/2 -translate-y-1/2 z-10"
                            pointerEvents="none"
                          >
                            <WarningCircle size={18} color={mutedColor} />
                          </View>
                          <Input
                            placeholder={t('profile.deleteConfirmPlaceholder')}
                            value={deleteConfirmation}
                            onChangeText={setDeleteConfirmation}
                            autoCapitalize="characters"
                            autoComplete="off"
                            className="pl-10"
                          />
                        </View>
                      </TextField>

                      <Button
                        variant="danger"
                        className="w-full"
                        onPress={handleDeleteAccount}
                        isDisabled={deleteSubmitting}
                      >
                        <Trash size={18} color={dangerForeground} />
                        {deleteSubmitting ? <Spinner size="sm" /> : null}
                        <Button.Label>
                          {deleteSubmitting
                            ? t('profile.deletingAccount')
                            : t('profile.deleteButton')}
                        </Button.Label>
                      </Button>
                    </View>
                  )}
                </View>
              </Card.Body>
            </Card>
          </View>
        ) : (
          <View className="gap-5">
            <Text className="text-sm text-muted text-center">{t('profile.notLoggedIn')}</Text>

            {isSignUp && (
              <TextField isDisabled={submitting}>
                <Label>{t('auth.fullName')}</Label>
                <View className="w-full relative">
                  <View
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10"
                    pointerEvents="none"
                  >
                    <User size={18} color={mutedColor} />
                  </View>
                  <Input
                    placeholder="John Doe"
                    value={name}
                    onChangeText={setName}
                    autoComplete="name"
                    className="pl-10"
                  />
                </View>
              </TextField>
            )}

            <TextField isDisabled={submitting}>
              <Label>{t('auth.email')}</Label>
              <View className="w-full relative">
                <View
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10"
                  pointerEvents="none"
                >
                  <EnvelopeSimple size={18} color={mutedColor} />
                </View>
                <Input
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  className="pl-10"
                />
              </View>
            </TextField>

            <TextField isDisabled={submitting}>
              <Label>{t('auth.password')}</Label>
              <View className="w-full relative">
                <View
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10"
                  pointerEvents="none"
                >
                  <Lock size={18} color={mutedColor} />
                </View>
                <Input
                  placeholder="••••••••"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete={isSignUp ? 'new-password' : 'password'}
                  className="pl-10"
                />
              </View>
            </TextField>

            <Button className="w-full mt-2" onPress={handleSubmit} isDisabled={submitting}>
              {submitting ? <Spinner size="sm" /> : null}
              <Button.Label>{isSignUp ? t('profile.signUp') : t('profile.signIn')}</Button.Label>
            </Button>

            <Button
              variant="ghost"
              onPress={() => setIsSignUp(!isSignUp)}
              isDisabled={submitting}
            >
              <Button.Label>{isSignUp ? t('auth.login') : t('auth.noAccount')}</Button.Label>
            </Button>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
