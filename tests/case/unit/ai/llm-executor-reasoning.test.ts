import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AIMessage, AIMessageChunk, HumanMessage } from '@langchain/core/messages'

const { createChatModelMock } = vi.hoisted(() => ({
  createChatModelMock: vi.fn()
}))

vi.mock('../../../../src/main/services/llm/chatModel', () => ({
  createChatModel: createChatModelMock
}))

import { createAiLlmExecutor } from '../../../../src/main/services/ai/llmExecutor'
import type { LlmRuntimeConfig } from '../../../../src/shared/types'

const baseConfig: LlmRuntimeConfig = {
  id: 'cfg-1',
  name: 'Unit Config',
  providerKind: 'openai-compatible',
  base_url: 'https://example.test/v1',
  model_name: 'deepseek-v4.1-flash',
  api_key: 'test-key'
}

const buildExecutor = (streamingMode: 'force_stream' | 'force_non_stream') =>
  createAiLlmExecutor({
    eventCtx: {
      runId: 'run-reasoning',
      sendEvent: () => undefined
    },
    defaultStreamingMode: streamingMode,
    getConfig: async () => baseConfig,
    saveConfig: async () => undefined,
    checkCancelled: () => undefined
  })

describe('ai unit llm executor reasoning channel', () => {
  beforeEach(() => {
    createChatModelMock.mockReset()
  })

  it('streams reasoning_content deltas to onReasoningDelta on the tool-calling path', async () => {
    createChatModelMock.mockImplementation(() => ({
      bindTools: () => ({
        stream: async () => ({
          async *[Symbol.asyncIterator]() {
            yield new AIMessageChunk({
              content: '',
              additional_kwargs: { reasoning_content: '先想' }
            })
            yield new AIMessageChunk({
              content: '',
              additional_kwargs: { reasoning_content: '一想' }
            })
            yield new AIMessageChunk({ content: '我来查一下' })
            yield new AIMessageChunk({
              content: '',
              tool_call_chunks: [
                {
                  name: 'lookup',
                  args: '{"q":"x"}',
                  id: 'call_1',
                  index: 0,
                  type: 'tool_call_chunk' as const
                }
              ]
            })
          }
        }),
        invoke: async () => {
          throw new Error('streaming path should not invoke')
        }
      })
    }))

    const reasoningDeltas: string[] = []
    const textDeltas: string[] = []
    const executor = buildExecutor('force_stream')
    const result = await executor.chatTools({
      caller: 'human.brain',
      taskId: 'task-reasoning-stream',
      messages: [new HumanMessage('查一下 x')],
      tools: [],
      onTextDelta: (text) => textDeltas.push(text),
      onReasoningDelta: (text) => reasoningDeltas.push(text)
    })

    expect(reasoningDeltas).toEqual(['先想', '一想'])
    expect(reasoningDeltas.join('')).toBe('先想一想')
    expect(textDeltas).toEqual(['我来查一下'])
    expect(result.message.content).toBe('我来查一下')
    expect(result.message.tool_calls).toHaveLength(1)
    expect(result.finishReason).toBe('tool_calls')
  })

  it('forwards the full reasoning once on the non-streaming tool-calling path', async () => {
    createChatModelMock.mockImplementation(() => ({
      bindTools: () => ({
        stream: async () => {
          throw new Error('non-streaming path should not stream')
        },
        invoke: async () =>
          new AIMessage({
            content: '直接回答',
            additional_kwargs: { reasoning_content: '整段推理' }
          })
      })
    }))

    const reasoningDeltas: string[] = []
    const executor = buildExecutor('force_non_stream')
    const result = await executor.chatTools({
      caller: 'human.brain',
      taskId: 'task-reasoning-invoke',
      messages: [new HumanMessage('问题')],
      tools: [],
      onReasoningDelta: (text) => reasoningDeltas.push(text)
    })

    expect(reasoningDeltas).toEqual(['整段推理'])
    expect(result.message.content).toBe('直接回答')
  })

  it('streams reasoning on the plain text path without polluting the answer text', async () => {
    createChatModelMock.mockImplementation(() => ({
      invoke: async () => ({ content: 'unexpected' }),
      stream: async () => ({
        async *[Symbol.asyncIterator]() {
          yield { content: '', additional_kwargs: { reasoning_content: '想' } }
          yield { content: '', additional_kwargs: { reasoning_content: '好了' } }
          yield { content: '答案' }
        }
      }),
      withConfig: () => {
        throw new Error('text output should not call withConfig')
      }
    }))

    const reasoningDeltas: string[] = []
    const executor = buildExecutor('force_stream')
    const result = await executor.chatText({
      caller: 'human.mouth',
      taskId: 'task-reasoning-text',
      schemaName: 'human_mouth_markdown',
      system: 'system prompt',
      user: 'user prompt',
      onReasoningDelta: (text) => reasoningDeltas.push(text)
    })

    expect(result).toBe('答案')
    expect(reasoningDeltas).toEqual(['想', '好了'])
  })

  it('prefers reasoning_content over reasoning and falls back to reasoning alone', async () => {
    createChatModelMock.mockImplementation(() => ({
      bindTools: () => ({
        stream: async () => ({
          async *[Symbol.asyncIterator]() {
            yield new AIMessageChunk({
              content: '',
              additional_kwargs: { reasoning_content: '主字段', reasoning: '主字段' }
            })
            yield new AIMessageChunk({
              content: '',
              additional_kwargs: { reasoning: '备用字段' }
            })
            yield new AIMessageChunk({ content: '完' })
          }
        }),
        invoke: async () => {
          throw new Error('streaming path should not invoke')
        }
      })
    }))

    const reasoningDeltas: string[] = []
    const executor = buildExecutor('force_stream')
    await executor.chatTools({
      caller: 'human.brain',
      taskId: 'task-reasoning-fields',
      messages: [new HumanMessage('问题')],
      tools: [],
      onReasoningDelta: (text) => reasoningDeltas.push(text)
    })

    // Both fields present: emit once (no doubling). Only `reasoning`: use it.
    expect(reasoningDeltas).toEqual(['主字段', '备用字段'])
  })

  it('stays silent when the provider returns no reasoning at all', async () => {
    createChatModelMock.mockImplementation(() => ({
      bindTools: () => ({
        stream: async () => ({
          async *[Symbol.asyncIterator]() {
            yield new AIMessageChunk({ content: '没有推理' })
            yield new AIMessageChunk({ content: '的回答' })
          }
        }),
        invoke: async () => {
          throw new Error('streaming path should not invoke')
        }
      })
    }))

    const reasoningDeltas: string[] = []
    const executor = buildExecutor('force_stream')
    const result = await executor.chatTools({
      caller: 'human.brain',
      taskId: 'task-reasoning-absent',
      messages: [new HumanMessage('问题')],
      tools: [],
      onReasoningDelta: (text) => reasoningDeltas.push(text)
    })

    expect(reasoningDeltas).toEqual([])
    expect(result.message.content).toBe('没有推理的回答')
  })
})
