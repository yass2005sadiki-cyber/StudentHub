import React, { useState } from "react";
import {
  ScrollView,
  KeyboardAvoidingView,
  TextInput,
  View,
  Platform,
} from "react-native";
import {
  T,
  Row,
  I,
  Tap,
  s,
  Button,
  Orbit,
  green,
  ink,
  mint,
  muted,
} from "../components/ui";
import { login, base, loginPath } from "../services/data";
export default function LoginScreen({ start }) {
  const [email, E] = useState(""),
    [pass, P] = useState(""),
    [visible, V] = useState(false),
    [error, err] = useState(""),
    [busy, B] = useState(false);
  const available = !!(base && loginPath);
  async function submit() {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !pass) {
      err("Vérifiez votre adresse e-mail et votre mot de passe.");
      return;
    }
    B(true);
    err("");
    try {
      start(await login(email.trim(), pass));
    } catch (e) {
      err(e.message);
      B(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          gap: 14,
          padding: 22,
        }}
      >
        <View
          style={{
            backgroundColor: ink,
            padding: 23,
            borderRadius: 27,
            overflow: "hidden",
            gap: 28,
            marginBottom: 10,
          }}
        >
          <Orbit />
          <Row>
            <I n="book-open" c={mint} />
            <T b color="white" size={20}>
              StudyHub
            </T>
          </Row>
          <T size={32} b color="white">
            Votre espace{"\n"}étudiant.
          </T>
        </View>
        <T b size={24}>
          Bienvenue !
        </T>
        <T b size={14}>
          Adresse e-mail
        </T>
        <Row style={s.field}>
          <I n="mail" c={muted} />
          <TextInput
            style={s.input}
            value={email}
            accessibilityLabel="Adresse e-mail"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            onChangeText={E}
            placeholder="nom@ecole.ma"
            placeholderTextColor={muted}
          />
        </Row>
        <T b size={14}>
          Mot de passe
        </T>
        <Row style={s.field}>
          <I n="lock" c={muted} />
          <TextInput
            style={s.input}
            value={pass}
            onChangeText={P}
            accessibilityLabel="Mot de passe"
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Votre mot de passe"
            placeholderTextColor={muted}
            onSubmitEditing={available ? submit : undefined}
          />
          <Tap
            label={visible ? "Masquer" : "Afficher"}
            onPress={() => V(!visible)}
            style={s.icon}
          >
            <I n={visible ? "eye-off" : "eye"} />
          </Tap>
        </Row>
        {error ? <T color="#AE3A29">{error}</T> : null}
        <Button disabled={!available || busy} onPress={submit}>
          {busy ? "Connexion…" : "Se connecter"}
        </Button>
        {!available && (
          <T size={13} color={muted}>
            Connexion étudiante en attente de la configuration de l’API.
          </T>
        )}
        <Button light disabled={busy} onPress={() => start({ demo: true })}>
          Explorer la démo
        </Button>
        {base ? (
          <Tap
            disabled={busy}
            style={{ alignItems: "center", padding: 10 }}
            onPress={() => start({ publicOnly: true, user: {} })}
          >
            <T color={green} b>
              Consulter les annonces du serveur
            </T>
          </Tap>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
