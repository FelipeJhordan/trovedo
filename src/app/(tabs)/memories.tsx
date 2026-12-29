import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { Grid } from '../../components/Grid';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { colors, radius, space } from '../../components/theme';
import { resolvePhoto } from '../../data/photos';
import { useStore } from '../../data/store';
import { formatDateBR } from '../../domain/dates';
import { searchMemories } from '../../domain/memories';

export default function MemoriesScreen() {
  const { memories, toggleFavorite } = useStore();
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const visible = searchMemories(memories, query, onlyFavorites);

  async function handleFavorite(id: string) {
    setError(null);
    try {
      await toggleFavorite(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a alteração.');
    }
  }

  return (
    <Screen title="Lembranças">
      <View style={styles.header}>
        <Button title="Nova lembrança" onPress={() => router.push('/memory/new')} />
        <TextField
          label="Buscar"
          value={query}
          onChangeText={setQuery}
          placeholder="Título ou descrição"
          autoCorrect={false}
          returnKeyType="search"
        />
        <View style={styles.filters}>
          <Chip
            label="Favoritas"
            selected={onlyFavorites}
            onPress={() => setOnlyFavorites((value) => !value)}
          />
        </View>
        {error && (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        )}
      </View>

      {visible.length === 0 ? (
        memories.length === 0 ? (
          <EmptyState title="Nenhuma lembrança ainda" hint="Toque em “Nova lembrança” para começar." />
        ) : (
          <EmptyState title="Nada encontrado" hint="Mude a busca ou o filtro de favoritas." />
        )
      ) : (
        <Grid>
          {visible.map((memory) => (
            <Card key={memory.id}>
              <Pressable
                style={styles.open}
                accessibilityRole="button"
                accessibilityLabel={`Abrir lembrança ${memory.title}`}
                onPress={() => router.push({ pathname: '/memory/[id]', params: { id: memory.id } })}
              >
                {memory.photo && (
                  <Image source={{ uri: resolvePhoto(memory.photo) }} style={styles.photo} />
                )}
                <Text style={styles.title} numberOfLines={2}>
                  {memory.title}
                </Text>
                <Text style={styles.date}>{formatDateBR(memory.date)}</Text>
              </Pressable>
              <View style={styles.filters}>
                <Chip
                  label={memory.favorite ? '★ Favorita' : '☆ Favoritar'}
                  selected={memory.favorite}
                  onPress={() => handleFavorite(memory.id)}
                />
              </View>
            </Card>
          ))}
        </Grid>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space(1.5), marginBottom: space(2) },
  filters: { flexDirection: 'row' },
  error: { color: colors.danger },
  open: { gap: space(0.5), marginBottom: space(1) },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
  date: { color: colors.muted, fontSize: 13 },
});
