import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { confirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { colors, radius, space } from '../../components/theme';
import { pickPhoto, removePhoto, resolvePhoto, savePhoto } from '../../data/photos';
import { useStore } from '../../data/store';
import { formatDateBR, todayISO } from '../../domain/dates';
import { newId } from '../../domain/id';
import type { FieldErrors, MemoryInput } from '../../domain/types';

export default function MemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useStore();

  // O formulário só monta com os dados carregados; o Screen mostra carregamento e erro.
  if (status !== 'ready') return <Screen>{null}</Screen>;
  return <MemoryForm key={id} routeId={id} />;
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/memories');
}

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function MemoryForm({ routeId }: { routeId: string }) {
  const { memories, saveMemory, deleteMemory } = useStore();
  const isNew = routeId === 'new';
  // Capturados na montagem: excluir não troca a tela para "não encontrada" antes de fechar.
  const [memory] = useState(() => memories.find((item) => item.id === routeId));
  const [id] = useState(() => (isNew ? newId() : routeId));

  const [title, setTitle] = useState(memory?.title ?? '');
  const [description, setDescription] = useState(memory?.description ?? '');
  const [dateText, setDateText] = useState(() => formatDateBR(memory?.date ?? todayISO()));
  const [favorite, setFavorite] = useState(memory?.favorite ?? false);
  const [photo, setPhoto] = useState(memory?.photo ?? null);
  const [pickedUri, setPickedUri] = useState<string | null>(null);

  const [errors, setErrors] = useState<FieldErrors<MemoryInput>>({});
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A ref barra o segundo toque antes de o estado re-renderizar.
  const busyRef = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function lock() {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setSubmitError(null);
    return true;
  }

  function unlock() {
    busyRef.current = false;
    setBusy(false);
  }

  async function handlePickPhoto() {
    if (!lock()) return;
    setPhotoNotice(null);
    try {
      const result = await pickPhoto();
      if (result.kind === 'picked') {
        setPickedUri(result.uri);
        setErrors((current) => ({ ...current, photo: undefined }));
      } else if (result.kind === 'denied') {
        setPhotoNotice(
          'O acesso às fotos foi negado, por isso não é possível escolher uma imagem. Libere o acesso nos ajustes do aparelho ou salve a lembrança sem foto.',
        );
      }
    } catch {
      setPhotoNotice('Não foi possível abrir a galeria. Você pode salvar a lembrança sem foto.');
    } finally {
      unlock();
    }
  }

  function handleRemovePhoto() {
    setPhoto(null);
    setPickedUri(null);
    setPhotoNotice(null);
    setErrors((current) => ({ ...current, photo: undefined }));
  }

  async function handleSave() {
    if (!lock()) return;
    setErrors({});

    let savedPhoto: string | null = null;
    if (pickedUri) {
      try {
        savedPhoto = await savePhoto(pickedUri);
      } catch {
        setSubmitError('Não foi possível salvar a foto. Tente de novo ou remova a foto.');
        unlock();
        return;
      }
    }

    // Se a lembrança não for gravada, a cópia recém-feita não pode ficar sobrando.
    const discardPhoto = () => {
      if (savedPhoto) removePhoto(savedPhoto).catch(() => {});
    };

    try {
      const result = await saveMemory(id, {
        title,
        description,
        dateText,
        photo: savedPhoto ?? photo,
        favorite,
      });
      if (!result.ok) {
        discardPhoto();
        setErrors(result.errors);
        setSubmitError('Confira os campos destacados.');
        unlock();
        return;
      }
      // Continua travado: a tela está fechando.
      if (mounted.current) close();
    } catch (e) {
      discardPhoto();
      setSubmitError(messageOf(e, 'Não foi possível salvar a lembrança.'));
      unlock();
    }
  }

  async function handleDelete() {
    if (!lock()) return;
    try {
      const confirmed = await confirm('Excluir lembrança', 'Esta ação não pode ser desfeita.');
      if (!confirmed) {
        unlock();
        return;
      }
      await deleteMemory(id);
      if (mounted.current) close();
    } catch (e) {
      setSubmitError(messageOf(e, 'Não foi possível excluir a lembrança.'));
      unlock();
    }
  }

  if (!isNew && !memory) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Lembrança' }} />
        <EmptyState title="Lembrança não encontrada" hint="Ela pode ter sido excluída." />
        <Button title="Voltar" onPress={close} />
      </Screen>
    );
  }

  const previewUri = pickedUri ?? (photo ? resolvePhoto(photo) : null);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {submitError && (
            <Text style={styles.error} accessibilityRole="alert">
              {submitError}
            </Text>
          )}
          <Button title="Salvar" onPress={handleSave} disabled={busy} />
        </View>
      }
    >
      <Stack.Screen options={{ title: isNew ? 'Nova lembrança' : 'Editar lembrança' }} />
      <View style={styles.form}>
        <TextField label="Título" value={title} onChangeText={setTitle} error={errors.title} />
        <TextField
          label="Descrição (opcional)"
          value={description}
          onChangeText={setDescription}
          error={errors.description}
          multiline
        />
        <TextField
          label="Data (DD/MM/AAAA)"
          value={dateText}
          onChangeText={setDateText}
          error={errors.dateText}
          placeholder="DD/MM/AAAA"
          keyboardType="numbers-and-punctuation"
        />
        <View style={styles.row}>
          <Chip label="Hoje" onPress={() => setDateText(formatDateBR(todayISO()))} />
          <Chip
            label={favorite ? '★ Favorita' : '☆ Favoritar'}
            selected={favorite}
            onPress={() => setFavorite((value) => !value)}
          />
        </View>

        {previewUri && (
          <Image
            source={{ uri: previewUri }}
            style={styles.photo}
            accessibilityLabel="Foto da lembrança"
          />
        )}
        <Button
          title={previewUri ? 'Trocar foto' : 'Adicionar foto'}
          variant="secondary"
          onPress={handlePickPhoto}
          disabled={busy}
        />
        {previewUri && (
          <Button title="Remover foto" variant="secondary" onPress={handleRemovePhoto} disabled={busy} />
        )}
        {photoNotice && (
          <Text style={styles.notice} accessibilityRole="alert">
            {photoNotice}
          </Text>
        )}
        {errors.photo && <Text style={styles.error}>{errors.photo}</Text>}

        {!isNew && (
          <Button title="Excluir lembrança" variant="danger" onPress={handleDelete} disabled={busy} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: space(1.5) },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius },
  notice: { color: colors.text },
  error: { color: colors.danger },
  footer: { gap: space(1) },
});
