import os
from operator import add
from typing import Annotated, TypedDict

from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
from rich import print

from browser_tools import browser_tools


class State(TypedDict):
    messages: Annotated[list, add]


def llm_node(state: State):
    llm = ChatOpenAI(model=os.environ["OPENAI_MODEL"])
    llm_w_tools = llm.bind_tools(browser_tools)

    response = llm_w_tools.invoke(state["messages"])
    print("LLM Response:", response)
    return {
        "messages": [response]
    }


agent = StateGraph(State)
agent.add_node("chatbot", llm_node)
agent.add_node("tools", ToolNode(browser_tools))

agent.add_edge(START, "chatbot")
agent.add_conditional_edges(
    "chatbot",
    tools_condition,
    {
        "tools": "tools",
        END: END,
    },
)
agent.add_edge("tools", "chatbot")
graph = agent.compile(checkpointer=InMemorySaver())
