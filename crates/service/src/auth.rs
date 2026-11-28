//! Who is calling. The token decides; a name in a request body does not.

use subtle::ConstantTimeEq;

use crate::Config;

/// What the presented token proves.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Principal {
    /// Auth is off: a development stack that believes what it is told.
    Open,
    /// The shared client token: may read, may not act as anyone.
    Client,
    /// A token belonging to one person or service.
    Actor(String),
}

impl Principal {
    #[must_use]
    pub fn may_act_as(&self, name: &str) -> bool {
        match self {
            Self::Open => true,
            Self::Client => false,
            Self::Actor(actor) => actor == name,
        }
    }
}

/// The tokens a service accepts.
#[derive(Debug, Clone, Default)]
pub(crate) struct Tokens {
    enabled: bool,
    shared: String,
    /// `(actor, token)`
    actors: Vec<(String, String)>,
}

fn same(a: &str, b: &str) -> bool {
    bool::from(a.as_bytes().ct_eq(b.as_bytes()))
}

impl Tokens {
    pub(crate) fn from_config(config: &Config) -> Self {
        let actors = config
            .get("auth_actor_tokens", "")
            .split(',')
            .filter_map(|pair| {
                let (actor, token) = pair.split_once('=')?;
                let (actor, token) = (actor.trim(), token.trim());
                (!actor.is_empty() && !token.is_empty())
                    .then(|| (actor.to_string(), token.to_string()))
            })
            .collect();
        Self {
            enabled: config.get("auth_mode", "off") == "token",
            shared: config.get("auth_token", ""),
            actors,
        }
    }

    /// `None` when the caller must be refused. An empty token never matches.
    pub(crate) fn identify(&self, given: &str) -> Option<Principal> {
        if !self.enabled {
            return Some(Principal::Open);
        }
        if given.is_empty() {
            return None;
        }
        if let Some((actor, _)) = self.actors.iter().find(|(_, token)| same(token, given)) {
            return Some(Principal::Actor(actor.clone()));
        }
        (!self.shared.is_empty() && same(&self.shared, given)).then_some(Principal::Client)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tokens() -> Tokens {
        Tokens::from_config(&Config::from_vars(
            [
                ("INTELLIOPS_AUTH_MODE", "token"),
                ("INTELLIOPS_AUTH_TOKEN", "shared"),
                (
                    "INTELLIOPS_AUTH_ACTOR_TOKENS",
                    "alice=a1, bob=b1,broken,=x,eve=",
                ),
            ]
            .map(|(k, v)| (k.to_string(), v.to_string())),
        ))
    }

    #[test]
    fn a_token_names_its_owner_and_nobody_else() {
        let alice = tokens().identify("a1");
        assert_eq!(alice, Some(Principal::Actor("alice".to_string())));
        assert!(alice.is_some_and(|p| p.may_act_as("alice") && !p.may_act_as("bob")));
    }

    #[test]
    fn the_shared_token_acts_as_nobody() {
        assert_eq!(tokens().identify("shared"), Some(Principal::Client));
        assert!(!Principal::Client.may_act_as("alice"));
    }

    #[test]
    fn unknown_and_empty_tokens_are_refused() {
        for given in ["", "nope", "x"] {
            assert_eq!(tokens().identify(given), None, "{given:?}");
        }
    }
}
