//! RocketMQ producer + consumer **skeleton**.
//!
//! The Rust RocketMQ client ecosystem is not yet stable on Rust 1.89:
//!   - `rocketmq-rust` 0.8.x (mxsm) requires nightly `#![feature(...)]`
//!   - `rocketmq` 5.0.0 (Apache 2023) fails to compile on current `time`
//!
//! So we ship the **shape** the rest of the app expects — `MqProducer`
//! component with `send(topic, tag, body)` plus `MqConsumerHandle` that
//! spawns a background task — but the actual broker IO is deferred. When
//! `allow_offline = true` (default) `send` is a no-op. Business code wires
//! a real client behind these signatures when one of the upstream crates
//! lands a stable-Rust release, or by talking to the RocketMQ HTTP proxy
//! directly via reqwest.

use std::sync::Arc;
use std::time::Duration;

use summer::component;
use summer::extractor::Config;
use tokio::task::JoinHandle;

use crate::config_models::RocketMqConfig;
use crate::{AppError, AppResult};

/// Producer handle. Cheap to clone (Arc inside).
#[derive(Clone)]
pub struct MqProducer {
    inner: Arc<ProducerInner>,
}

struct ProducerInner {
    cfg: RocketMqConfig,
}

#[component]
fn mq_producer(Config(cfg): Config<RocketMqConfig>) -> MqProducer {
    tracing::info!(
        proxy = %cfg.proxy_url,
        allow_offline = cfg.allow_offline,
        "RocketMQ producer skeleton registered (no broker wiring yet)"
    );
    MqProducer {
        inner: Arc::new(ProducerInner { cfg }),
    }
}

impl MqProducer {
    /// Send a message. Today this is a logging-only stub. Replace the body
    /// with real broker IO once a stable RocketMQ client lands.
    pub async fn send(&self, topic: &str, tag: Option<&str>, body: Vec<u8>) -> AppResult<()> {
        tracing::debug!(
            topic,
            tag,
            body_len = body.len(),
            "MqProducer.send (stub, no broker call)"
        );
        if self.inner.cfg.allow_offline {
            Ok(())
        } else {
            Err(AppError::Internal(anyhow::anyhow!(
                "RocketMQ client not implemented; wire real producer in src/components/mq.rs"
            )))
        }
    }

    pub fn config(&self) -> &RocketMqConfig {
        &self.inner.cfg
    }
}

/// Holds the consumer's background task. Dropping this handle aborts the
/// task; we keep it alive by registering as a component.
#[derive(Clone)]
pub struct MqConsumerHandle {
    _task: Arc<JoinHandle<()>>,
}

#[component]
fn mq_consumer(Config(cfg): Config<RocketMqConfig>) -> MqConsumerHandle {
    let task = tokio::spawn(async move {
        tracing::info!(
            topic = %cfg.example_topic,
            group = %cfg.consumer_group,
            proxy = %cfg.proxy_url,
            "RocketMQ consumer skeleton started (stub, no broker wiring)"
        );
        loop {
            tokio::time::sleep(Duration::from_secs(60)).await;
            tracing::trace!("RocketMQ consumer skeleton heartbeat");
        }
    });

    MqConsumerHandle {
        _task: Arc::new(task),
    }
}
