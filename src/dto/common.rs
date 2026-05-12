use schemars::JsonSchema;
use serde::Serialize;

#[derive(Debug, Serialize, JsonSchema)]
pub struct PageResponse<T> {
    pub list: Vec<T>,
    pub total: u64,
}
