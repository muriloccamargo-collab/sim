import React,{useEffect,useMemo,useState} from 'react';
import {View,Text,TextInput,Pressable,ScrollView,ActivityIndicator} from 'react-native';
import {Ionicons,MaterialCommunityIcons} from '@expo/vector-icons';
import {usePreferences,useThemedStyles} from '../../../context/PreferencesContext';
import MenuGlobal from '../../../Components/MenuGlobal/MenuGlobal';
import {listarIntegracoes} from '../../../services/integracoesApi';
import {createStyles} from './integracoesStyle';

export default function Integracoes({activeMenu='integracoes',onNavigate}){
    const {colors}=usePreferences();
    const styles=useThemedStyles(createStyles);
    const [integracoes,setIntegracoes]=useState([]);
    const [busca,setBusca]=useState('');
    const [loading,setLoading]=useState(true);
    const [erro,setErro]=useState('');

    useEffect(()=>{
        carregarIntegracoes();
    },[]);

    async function carregarIntegracoes(){
        try{
            setLoading(true);
            setErro('');
            const dados=await listarIntegracoes();
            const lista=Array.isArray(dados)?dados:Array.isArray(dados?.items)?dados.items:[];
            setIntegracoes(lista);
        }catch(error){
            console.error('Erro ao carregar integrações:',error?.response?.data??error);
            setErro('Não foi possível carregar as integrações.');
        }finally{
            setLoading(false);
        }
    }

    const lista=useMemo(()=>{
        const termo=busca.trim().toLowerCase();

        const normalizadas=integracoes.map(item=>{
            const data=item.dataUltimaSincronizacao??item.DataUltimaSincronizacao;
            const status=item.conectado??item.Conectado;

            return{
                id:item.idIntegracao??item.IdIntegracao??item.id,
                nome:item.nomeEmpresa??item.NomeEmpresa??item.nome??item.Nome??'Empresa sem nome',
                data,
                conectado:typeof status==='boolean'?status:!!data
            };
        });

        const filtradas=termo
            ?normalizadas.filter(item=>item.nome.toLowerCase().includes(termo))
            :normalizadas;

        return filtradas.sort((a,b)=>{
            return new Date(b.data??0).getTime()-new Date(a.data??0).getTime();
        });
    },[integracoes,busca]);

    function formatarData(data){
        if(!data)return 'Ainda não sincronizado';

        const dataValida=new Date(data);

        if(Number.isNaN(dataValida.getTime()))
            return 'Data indisponível';

        const dia=dataValida.toLocaleDateString('pt-BR');
        const hora=dataValida.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});

        return `${dia} às ${hora}`;
    }

    return(
        <View style={styles.container}>
            <MenuGlobal activeMenu={activeMenu} onNavigate={onNavigate}/>
            <ScrollView
                style={styles.conteudo}
                contentContainerStyle={styles.conteudoInterno}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.cabecalho}>
                    <View style={styles.tituloLinha}>
                        <MaterialCommunityIcons name="power-plug-outline" size={28} color={colors.text}/>
                        <Text style={styles.titulo}>Integrações Corporativas</Text>
                    </View>
                    <Text style={styles.subtitulo}>Empresas identificadas nos documentos processados</Text>
                </View>

                <View style={styles.toolbar}>
                    <View style={styles.searchBox}>
                        <Ionicons name="search" size={18} color={colors.text}/>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Pesquisar empresa..."
                            placeholderTextColor={colors.textMuted}
                            value={busca}
                            onChangeText={setBusca}
                        />
                    </View>
                </View>

                {loading?(
                    <View style={styles.vazio}>
                        <ActivityIndicator size="large" color={colors.text}/>
                    </View>
                ):erro?(
                    <View style={styles.vazio}>
                        <Text style={styles.textoVazio}>{erro}</Text>
                        <Pressable onPress={carregarIntegracoes}>
                            <Text style={styles.textoVazio}>Tentar novamente</Text>
                        </Pressable>
                    </View>
                ):lista.length===0?(
                    <View style={styles.vazio}>
                        <MaterialCommunityIcons name="domain" size={42} color="#164A4A"/>
                        <Text style={styles.textoVazio}>Nenhuma empresa identificada</Text>
                    </View>
                ):(
                    <View style={styles.grade}>
                        {lista.map(item=>{
                            const conectado=item.conectado;
                            return(
                                <View key={item.id??item.nome} style={styles.card}>
                                    <View style={styles.cardTopo}>
                                        <View style={styles.logoBox}>
                                            <MaterialCommunityIcons name="domain" size={27} color="#FFFFFF"/>
                                        </View>
                                        <View style={styles.topoTexto}>
                                            <Text style={styles.nomeIntegracao}>{item.nome}</Text>
                                            <View style={[styles.selo,conectado?styles.seloConectado:styles.seloDesconectado]}>
                                                <View style={[styles.seloPonto,conectado?styles.seloPontoConectado:styles.seloPontoDesconectado]}/>
                                                <Text style={[styles.seloTexto,conectado?styles.seloTextoConectado:styles.seloTextoDesconectado]}>
                                                    {conectado?'Conectado':'Desconectado'}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>

                                    <View style={styles.linhaInfo}>
                                        <MaterialCommunityIcons name="plus" size={16} color={colors.text}/>
                                        <Text style={styles.textoInfo}>Integração de notas fiscais e dados cadastrais</Text>
                                    </View>

                                    <View style={styles.linhaInfo}>
                                        <MaterialCommunityIcons name="sync" size={16} color={colors.text}/>
                                        <View style={{flex:1}}>
                                            <Text style={styles.rotuloSync}>Última sincronização</Text>
                                            <Text style={styles.dataSync}>{formatarData(item.data)}</Text>
                                        </View>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}