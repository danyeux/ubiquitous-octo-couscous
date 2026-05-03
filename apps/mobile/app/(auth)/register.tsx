import { Redirect } from 'expo-router';

export default function RegisterScreen() {
  return <Redirect href={{ pathname: '/profile', params: { mode: 'signup' } }} />;
}